import { Service } from "typedi"
import { Upload } from "@app/models/upload.model"
import paginate from "jw-paginate"
import { Collection } from "@app/models/collection.model"
import Sequelize, { Includeable, Op } from "sequelize"
import utils from "@app/lib/utils"
import { User } from "@app/models/user.model"
import sequelize from "@app/db"
import { CollectionItem } from "@app/models/collectionItem.model"
import { Star } from "@app/models/star.model"
import { AutoCollectApproval } from "@app/models/autoCollectApproval.model"
import axios from "axios"
import * as fs from "fs"
import Errors from "@app/lib/errors"
import { Plan } from "@app/models/plan.model"
import { CacheService } from "@app/services/cache.service"
import { partialUserBase } from "@app/classes/graphql/user/partialUser"
import {
  Filter,
  GalleryInput,
  Order,
  SearchMode,
  Sort,
  Type
} from "@app/classes/graphql/gallery/galleryInput"
import { PaginatedGalleryResponse } from "@app/classes/graphql/gallery/galleryResponse"
import { CollectionUser } from "@app/models/collectionUser.model"
import { SocketNamespaces } from "@app/classes/graphql/SocketEvents"
import { GraphQLError } from "graphql/error"
import { pubSub } from "@app/lib/graphql/pubsub"
import { Response } from "express"
import JSZip from "jszip"
import redisClient from "@app/redis"
import { AwsService } from "@app/services/aws.service"
import crypto from "crypto"
import cryptoRandomString from "crypto-random-string"
import path from "path"

const PART_SIZE = 20 * 1024 * 1024

@Service()
export class GalleryService {
  constructor(
    private readonly cacheService: CacheService,
    private readonly awsService: AwsService
  ) {}
  async getRandomAttachment(
    id: number,
    type: "user" | "collection" | "starred" = "user"
  ): Promise<Upload> {
    let include: object[]

    switch (type) {
      case "collection":
        include = [
          {
            model: CollectionItem,
            as: "item",
            required: true,
            where: {
              collectionId: id
            }
          }
        ]
        break
      case "starred":
        include = [
          {
            model: Star,
            as: "starred",
            required: true,
            where: {
              userId: id
            }
          }
        ]
        break
      default:
        include = []
    }

    const where = type === "starred" || type === "user" ? { userId: id } : {}

    return await Upload.findOne({
      where: {
        ...where,
        deletable: true
      },
      include,
      // @ts-ignore
      order: [[sequelize.literal("RAND()")]]
    })
  }

  async deleteUpload(id: number, userId: number) {
    const upload = await Upload.findOne({
      where: {
        id,
        userId,
        deletable: true
      }
    })
    if (upload) {
      await User.update(
        {
          quota: sequelize.literal("quota -" + upload.fileSize)
        },
        {
          where: {
            id: userId
          }
        }
      )
      await CollectionItem.destroy({
        where: {
          attachmentId: id
        }
      })
      await Star.destroy({
        where: {
          attachmentId: id
        }
      })
      await AutoCollectApproval.destroy({
        where: {
          uploadId: id
        }
      })
      await upload.destroy()
      this.bumpGalleryCountVersion(userId).catch(() => {})
      try {
        if (upload.location === "local") {
          if (!upload.attachment) return
          await fs.unlinkSync(global.storageRoot + upload.attachment)
        } else {
          const location = upload.location.split("/")[1].split(":")[0]
          console.log(location)
          if (!location) return
          await this.awsService.deleteFile(
            location,
            upload.location.split("/")[0]
          )
        }
      } catch (e) {
        console.log(e)
      }
      pubSub.publish(`DELETE_UPLOAD:${userId}`, id)
      socket.of(SocketNamespaces.GALLERY).to(userId).emit("delete", id)

      // Clear out the user AutoCollects cache
      let autoCollects = (await redisClient.json.get(
        `autoCollects:${upload.userId}`
      )) as Collection[] | null
      if (autoCollects?.length) {
        autoCollects = autoCollects.map((collection) => {
          // if there's a difference emit a WS
          if (
            collection.autoCollectApprovals.find(
              (approval) => approval.uploadId === id
            )
          ) {
            socket
              .of(SocketNamespaces.AUTO_COLLECTS)
              .to(upload.userId)
              .emit("autoCollectApproval", {
                type: "deny"
              })
          }
          collection.autoCollectApprovals =
            collection.autoCollectApprovals.filter(
              (approval) => approval.uploadId !== id
            )
          return collection
        })
        autoCollects = autoCollects.filter(
          (collection) => collection.autoCollectApprovals.length
        )
        await redisClient.json.set(
          `autoCollects:${upload.userId}`,
          "$",
          autoCollects as any
        )
      }
      return true
    } else {
      return false
    }
  }

  async createUpload(
    userId: number,
    file: any,
    precache: boolean = false,
    deletable: boolean = true
  ) {
    /// read the file
    const attachment =
      file.filename ||
      cryptoRandomString({ length: 14, type: "alphanumeric" }) +
        path.extname(file.originalname)

    const fileStream = fs.createReadStream(
      `${global.storageRoot}/${attachment}`,
      { highWaterMark: PART_SIZE }
    )

    const hash = crypto.createHash("sha256")
    const hashKey = await new Promise(function (resolve, reject) {
      fileStream.on("data", (data) => {
        hash.update(data)
      })
      fileStream.on("end", () => {
        resolve(hash.digest("hex"))
      })
      fileStream.on("error", (err) => {
        reject(err)
      })
    })

    const upload = await Upload.create({
      attachment, // Attachment hash
      userId: userId,
      originalFilename: file.originalname,
      name: file.originalname,
      type: utils.getTypeByMime(
        file.mimetype,
        file.originalname?.split(".")[1] || ".bin"
      ),
      mimeType: file.mimetype,
      fileSize: file.size,
      deletable,
      sha256sum: hashKey
    })
    await User.update(
      {
        quota: sequelize.literal("quota +" + file.size)
      },
      {
        where: {
          id: userId
        }
      }
    )
    const url =
      "https://" + (await utils.getUserDomain(userId)) + upload.attachment
    this.bumpGalleryCountVersion(userId).catch(() => {})
    if (process.env.NODE_ENV !== "test")
      await queue.queue?.add(upload.id.toString(), upload)
    else utils.postUpload(upload)
    try {
      if (precache && config.discord?.token && config.discord.webhook) {
        if (upload.type === "image" || upload.type === "video") {
          axios.post(config.discord.webhook, {
            content: url + " precache."
          })
        }
      }
    } catch {
      //
    }
    return {
      upload: await this.getAttachment(upload.attachment, userId),
      url
    }
  }

  async getGalleryV4(
    id: number | undefined,
    input: GalleryInput,
    limit: number = 12,
    excludedCollections: number[] | null
  ): Promise<PaginatedGalleryResponse> {
    let sortParams: any
    switch (input.order) {
      case Order.RANDOM:
        sortParams = [sequelize.literal("RAND()")]
        break
      default:
        if (input.sort === Sort.ADDED_AT && input.type !== Type.PERSONAL) {
          sortParams = [
            input.type === Type.COLLECTION
              ? { model: CollectionItem, as: "item" }
              : input.type === Type.STARRED
              ? { model: Star, as: "starred" }
              : input.type === Type.AUTO_COLLECT
              ? { model: AutoCollectApproval, as: "autoCollectApproval" }
              : {},
            "createdAt",
            input.order || "DESC"
          ]
        } else {
          sortParams = [
            input.sort === "addedAt" ? "createdAt" : input.sort || "createdAt",
            input.order || "DESC"
          ]
        }
        break
    }

    const effectiveLimit = limit || 12
    const offset = Math.max(0, (input.page || 1) * effectiveLimit - effectiveLimit)
    const allowed = [
      Filter.IMAGES,
      Filter.VIDEOS,
      Filter.TEXT,
      Filter.OTHER,
      Filter.AUDIO,
      Filter.PASTE
    ]
    if (
      (input.filters?.includes(Filter.SHARED) ||
        input.filters?.includes(Filter.OWNED)) &&
      input.type === Type.PERSONAL
    ) {
      throw new GraphQLError(
        "Cannot used SHARED and OWNED filter types on the Personal Gallery."
      )
    }
    const type = input.filters?.filter((f) => allowed.includes(f))?.length
      ? {
          [Op.in]: input.filters?.filter((f) => allowed.includes(f))
        }
      : undefined
    const base: {
      [key: string]: any
      [Op.or]?: any[]
      [Op.and]?: any[]
    } = {
      deletable: input.filters?.includes(Filter.INCLUDE_UNDELETABLE)
        ? undefined
        : !input.filters?.includes(Filter.ONLY_UNDELETABLE),
      attachment: input.filters?.includes(Filter.GIFS)
        ? { [Op.like]: "%.gif" }
        : undefined,
      type,
      userId:
        input.type === Type.PERSONAL || input.filters?.includes(Filter.OWNED)
          ? id
          : input.filters?.includes(Filter.SHARED)
          ? { [Op.not]: id }
          : undefined
    }
    if (input.filters?.includes(Filter.NO_COLLECTION)) {
      const sanitizedExcluded = Array.isArray(excludedCollections)
        ? excludedCollections
            .map((c) => Number(c))
            .filter((c) => Number.isInteger(c) && c > 0)
        : []
      const exclusionClause = sanitizedExcluded.length
        ? ` AND ci.collectionId NOT IN (${sanitizedExcluded.join(",")})`
        : ""
      base[Op.and] = [
        sequelize.literal(
          `NOT EXISTS (SELECT 1 FROM \`CollectionItems\` ci WHERE ci.\`attachmentId\` = \`Upload\`.\`id\`${exclusionClause})`
        )
      ]
    }
    const searchQuery = input.search?.trim()
    if (searchQuery) {
      const searchConditions: any[] = [
        { name: { [Op.like]: `%${searchQuery}%` } },
        { attachment: { [Op.like]: `%${searchQuery}%` } }
      ]
      if (input.filters?.includes(Filter.INCLUDE_METADATA)) {
        searchConditions.push({
          textMetadata: { [Op.like]: `%${searchQuery}%` }
        })
      }
      if (/^[a-f0-9]{64}$/i.test(searchQuery)) {
        searchConditions.push({ sha256sum: { [Op.eq]: searchQuery } })
      }
      base[Op.or] = searchConditions
    }
    let include: Includeable[] = []
    switch (input.type) {
      case Type.COLLECTION:
        include = [
          {
            model: CollectionItem,
            as: "item",
            required: true,
            where: {
              collectionId: input.collectionId
            }
          }
        ]
        break
      case Type.STARRED:
        include = [
          {
            model: Star,
            as: "starred",
            required: true,
            where: {
              userId: id
            }
          }
        ]
        break
      case Type.AUTO_COLLECT:
        include = [
          {
            model: AutoCollectApproval,
            as: "autoCollectApproval",
            required: true,
            where: {
              userId: id,
              collectionId: input.collectionId
            }
          }
        ]
        break
      case Type.MQUEUE:
        if (input.filters?.includes(Filter.ADMIN_FLAGGED)) {
          base.flagged = true
        } else {
          base.approved = false
        }
        include = [
          {
            model: User,
            as: "user",
            attributes: partialUserBase,
            where: {
              trusted: false
            },
            required: true
          }
        ]
    }
    // -- ADVANCED SEARCH --
    for (const search of input.advanced || []) {
      switch (search.mode) {
        case SearchMode.BEFORE:
          base.createdAt = {
            [Op.lte]: search.value
          }
          break
        case SearchMode.DURING:
          // Separated by ..
          const dates: string[] | Date[] = search.value.split("..")
          if (dates.length !== 2) {
            throw new GraphQLError("Invalid date range.")
          }
          let dateRange: Date[]
          try {
            dateRange = dates.map((date) => new Date(date))
          } catch {
            throw new GraphQLError("Invalid date range.")
          }
          base.createdAt = {
            [Op.between]: dateRange
          }
          break
        case SearchMode.AFTER:
          base.createdAt = {
            [Op.gte]: search.value
          }
          break
        case SearchMode.USER:
          // Removing this will allow anyone to view any user's uploads
          if (input.type === Type.PERSONAL) {
            continue
          }
          const user = await User.findOne({
            where: {
              username: search.value
            },
            attributes: ["id"]
          })
          base.userId = user ? user.id : -1
          break
      }
    }
    // -- END ADVANCED SEARCH --
    // delete undefined keys
    Object.keys(base).forEach(
      (key) => base[key] === undefined && delete base[key]
    )
    const uploads = await Upload.findAll({
      where: base,
      include,
      limit: effectiveLimit,
      offset,
      attributes: {
        exclude: ["data"],
        include: ["flagged", "approved"]
      },
      order: [sortParams]
    })
    let count: number
    if (
      uploads.length < effectiveLimit &&
      (offset === 0 || uploads.length > 0)
    ) {
      count = offset + uploads.length
    } else {
      const cacheKey = await this.getGalleryCountCacheKey(id, input)
      const cachedCount = await this.getCachedGalleryCount(cacheKey)
      if (cachedCount !== null) {
        count = cachedCount
      } else {
        count = await Upload.count({
          where: base,
          include,
          distinct: include.length > 0
        })
        if (count > 100) {
          this.setCachedGalleryCount(cacheKey, count).catch(() => {})
        }
      }
    }
    const pager = paginate(count, input.page, effectiveLimit)
    return {
      items: uploads,
      pager
    }
  }

  private async bumpGalleryCountVersion(userId?: number) {
    if (!userId || !redisClient?.isOpen) return
    await redisClient.incr(`galleryCountVer:${userId}`)
  }

  private async getGalleryCountCacheKey(
    userId: number | undefined,
    input: GalleryInput
  ): Promise<string | null> {
    if (!userId || !redisClient?.isOpen) return null
    try {
      const version =
        (await redisClient.get(`galleryCountVer:${userId}`)) || "0"
      const signature = crypto
        .createHash("sha256")
        .update(
          JSON.stringify({
            type: input.type,
            collectionId: input.collectionId,
            filters: input.filters,
            search: input.search?.trim() || "",
            advanced: input.advanced
          })
        )
        .digest("hex")
        .slice(0, 16)
      return `galleryCount:${userId}:${version}:${signature}`
    } catch {
      return null
    }
  }

  private async getCachedGalleryCount(
    cacheKey: string | null
  ): Promise<number | null> {
    if (!cacheKey || !redisClient?.isOpen) return null
    try {
      const val = await redisClient.get(cacheKey)
      if (val === null) return null
      const parsed = Number(val)
      return Number.isFinite(parsed) ? parsed : null
    } catch {
      return null
    }
  }

  private async setCachedGalleryCount(
    cacheKey: string | null,
    count: number
  ): Promise<void> {
    if (!cacheKey || !redisClient?.isOpen) return
    await redisClient.set(cacheKey, String(count), { EX: 60 })
  }

  async getGallery(
    id: number,
    page: number = 1,
    search?: string,
    filter: string = "all",
    showMetadata: boolean = true,
    type: "user" | "collection" | "starred" | "autoCollect" = "user",
    itemsPerPage: number = 12,
    sort: "newest" | "oldest" | "size" = "newest",
    array: boolean = false,
    userId?: number,
    excludedCollections?: number[] | null
  ) {
    let sortParams: Sequelize.OrderItem = ["createdAt", "DESC"]
    if (sort === "oldest") {
      sortParams = ["createdAt", "ASC"]
    } else if (sort === "size") {
      sortParams = ["fileSize", "DESC"]
    }
    const offset = page * itemsPerPage - itemsPerPage || 0
    let base = {
      deletable: true
    } as {
      [key: string]: any
      [Op.and]?: any[]
    }
    if (filter !== "all" && filter !== "gif" && filter !== "nonCollectivized") {
      base.type = filter
    }
    if (filter === "gif") {
      base.attachment = { [Op.like]: "%.gif" }
    }
    // if filter nonCollectivized it cannot belong in any collections
    if (filter === "nonCollectivized") {
      const sanitizedExcluded = Array.isArray(excludedCollections)
        ? excludedCollections
            .map((c) => Number(c))
            .filter((c) => Number.isInteger(c) && c > 0)
        : []
      const exclusionClause = sanitizedExcluded.length
        ? ` AND ci.collectionId NOT IN (${sanitizedExcluded.join(",")})`
        : ""
      base[Op.and] = [
        sequelize.literal(
          `NOT EXISTS (SELECT 1 FROM \`CollectionItems\` ci WHERE ci.\`attachmentId\` = \`Upload\`.\`id\`${exclusionClause})`
        )
      ]
    }
    if (type === "user") {
      base.userId = id
    }
    const metadata = {
      [Op.or]: [
        {
          originalFilename: { [Op.like]: "%" + search + "%" }
        },
        { attachment: { [Op.like]: "%" + search + "%" } },
        { data: { [Op.like]: "%" + search + "%" } },
        { textMetadata: { [Op.like]: "%" + search + "%" } }
      ]
    }
    const noMetadata = {
      [Op.or]: [
        {
          originalFilename: { [Op.like]: "%" + search + "%" }
        },
        { attachment: { [Op.like]: "%" + search + "%" } },
        { data: { [Op.like]: "%" + search + "%" } }
      ]
    }
    const where = showMetadata
      ? { ...base, ...metadata }
      : { ...base, ...noMetadata }
    let include: object = []
    if (type === "collection") {
      include = [
        {
          model: Star,
          as: "starred",
          required: false,
          where: {
            userId: userId
          }
        },
        {
          model: CollectionItem,
          as: "item",
          required: true,
          where: {
            collectionId: id
          }
        }
      ]
    } else if (type === "starred") {
      include = [
        {
          model: Collection,
          as: "collections",
          attributes: ["id", "name"]
        },
        {
          model: Star,
          as: "starred",
          required: true,
          where: {
            userId: id
          }
        },
        {
          model: User,
          as: "user",
          attributes: partialUserBase
        }
      ]
    } else if (type === "autoCollect") {
      include = [
        {
          model: Star,
          as: "starred",
          required: false,
          where: {
            userId: userId
          }
        },
        {
          model: AutoCollectApproval,
          as: "autoCollectApproval",
          required: true,
          where: {
            userId: userId,
            collectionId: id
          }
        },
        {
          model: Collection,
          as: "collections",
          attributes: ["id", "name", "userId"],
          required: false,
          where: {
            [Op.or]: [
              {
                userId: userId ?? 0
              }
            ]
          },
          include: [
            {
              model: CollectionUser,
              as: "recipient",
              attributes: ["recipientId"],
              required: false,
              where: {
                recipientId: userId ?? 0
              }
            }
          ]
        }
      ]
    } else {
      include = [
        {
          model: Star,
          as: "starred",
          required: false,
          where: {
            userId: id
          }
        },
        {
          model: Collection,
          as: "collections",
          attributes: ["id", "name", "userId"]
        },
        {
          model: User,
          as: "user",
          attributes: partialUserBase
        }
      ]
    }
    let uploads
    if (type === "collection") {
      uploads = await CollectionItem.findAll({
        where: {
          collectionId: id
        },
        include: [
          {
            model: User,
            as: "user",
            attributes: partialUserBase
          },
          {
            model: Upload,
            as: "attachment",
            where,
            required: true,
            include: [
              {
                model: Collection,
                as: "collections",
                attributes: ["id", "name", "userId"]
              }
            ]
          }
        ],
        offset,
        limit: itemsPerPage,
        order: [["pinned", "DESC"], sortParams]
      })
      uploads = uploads.map((upload: any) => {
        return {
          item: {
            ...upload.toJSON(),
            attachment: null
          },
          user: upload.user.toJSON(),
          ...upload.attachment.toJSON()
        }
      })
    } else {
      uploads = await Upload.findAll({
        where,
        include,
        limit: itemsPerPage,
        offset,
        order: [sortParams]
        /* type === "collection"
            ? [
                [
                  {
                    model: CollectionItem,
                    as: "item"
                  },
                  "pinned",
                  "DESC"
                ],
                ["createdAt", "DESC"]
              ]
            : [["createdAt", "DESC"]]*/
      })
    }
    if (array) return uploads
    let uploadCount
    if (type === "collection") {
      uploadCount = await CollectionItem.count({
        where: {
          collectionId: id
        },
        distinct: true,
        include: [
          {
            model: Upload,
            as: "attachment",
            where,
            required: true
          }
        ]
      })
    } else {
      uploadCount = await Upload.count({
        where,
        include,
        distinct: true
      })
    }
    const pager = paginate(uploadCount || uploads.length, page, itemsPerPage)
    return {
      gallery: uploads,
      pager
    }
  }

  async starUpload(attachment: string, userId: number) {
    const upload = await Upload.findOne({
      where: {
        attachment
      }
    })
    if (!upload) {
      throw Errors.ATTACHMENT_NOT_FOUND_ROUTE
    }
    const star = await Star.findOne({
      where: {
        userId,
        attachmentId: upload.id
      }
    })
    if (star) {
      await star.destroy()
      this.bumpGalleryCountVersion(userId).catch(() => {})
      pubSub.publish(`UPDATE_UPLOADS:${userId}`, [
        {
          ...upload.toJSON(),
          starred: null
        }
      ])
      socket
        .of(SocketNamespaces.GALLERY)
        .to(userId)
        .emit("update", [
          {
            ...upload.toJSON(),
            starred: null
          }
        ])
      return {
        status: false,
        star: null
      }
    } else {
      const star = await Star.create({
        userId,
        attachmentId: upload.id
      })
      this.bumpGalleryCountVersion(userId).catch(() => {})
      pubSub.publish(`UPDATE_UPLOADS:${userId}`, [
        {
          ...upload.toJSON(),
          starred: star.toJSON()
        }
      ])
      socket
        .of(SocketNamespaces.GALLERY)
        .to(userId)
        .emit("update", [
          {
            ...upload.toJSON(),
            starred: star.toJSON()
          }
        ])
      return {
        status: true,
        star: star.toJSON()
      }
    }
  }

  async getAttachment(attachment: string, userId?: number) {
    const upload = await Upload.findOne({
      where: {
        attachment
      },
      include: [
        {
          model: Star,
          as: "starred",
          required: false,
          where: {
            userId: userId || 0
          }
        },
        {
          model: User,
          as: "user",
          attributes: [
            "id",
            "username",
            "avatar",
            "administrator",
            "moderator",
            "planId",
            "createdAt",
            "updatedAt"
          ],
          include: [
            {
              model: Plan,
              as: "plan"
            }
          ]
        }
      ]
    })
    if (!upload) {
      throw Errors.ATTACHMENT_NOT_FOUND_ROUTE
    }
    upload.dataValues.collections = []
    upload.collections = []
    return upload
  }

  async getAttachmentsByCollectionId(collectionId: number): Promise<Upload[]> {
    const uploads = await Upload.findAll({
      include: [
        {
          model: Collection,
          as: "collections",
          where: {
            id: collectionId
          }
        }
      ]
    })

    if (!uploads) throw Errors.ATTACHMENT_NOT_FOUND_ROUTE

    return uploads
  }

  async downloadAttachments(
    attachments: Upload[],
    res: Response | undefined = undefined
  ) {
    if (attachments.length > 0) {
      const zip: JSZip = new JSZip()
      const size: number = attachments.reduce(
        (acc: number, file: Upload) => acc + file.fileSize,
        0
      )

      if (size > 10737418240) throw Errors.COLLECTION_TOO_BIG_TO_DOWNLOAD

      for (let attachment of attachments) {
        attachment = await this.getAttachment(
          attachment.attachment,
          attachment.userId
        )

        const file: Buffer = fs.readFileSync(
          `${global.storageRoot}/${attachment.attachment}`
        )

        if (!file) throw new Error("Couldn't archive collection.")

        zip.file(
          `${attachment.originalFilename.split(".")[0]}.${
            attachment.attachment
          }`,
          file
        )
      }

      const buffer: Buffer = await zip.generateAsync({
        type: "nodebuffer",
        compression: "DEFLATE",
        compressionOptions: { level: 9 },
        streamFiles: true
      })

      if (res) {
        // send the zip file to the client
        res.setHeader("Content-Type", "application/zip")
        res.setHeader("Content-Length", buffer.length)
        res.send(buffer)
        return res
      } else {
        return buffer
      }
    } else {
      throw Errors.COLLECTION_EMPTY_TO_DOWNLOAD
    }
  }
}
