import DataLoader from "dataloader"
import { EXPECTED_OPTIONS_KEY } from "dataloader-sequelize"
import {
  PartialUserBase,
  partialUserBase
} from "@app/classes/graphql/user/partialUser"
import { User } from "@app/models/user.model"
import {
  Arg,
  Ctx,
  FieldResolver,
  Int,
  Mutation,
  Query,
  Resolver,
  Root,
  Subscription
} from "type-graphql"
import { UserUtilsService } from "@app/services/userUtils.service"
import { Service } from "typedi"
import { Context } from "@app/types/graphql/context"
import { GraphQLScalarType } from "graphql/type"
import { Upload } from "@app/models/upload.model"
import {
  Filter,
  GalleryInput,
  Type
} from "@app/classes/graphql/gallery/galleryInput"
import { Collection } from "@app/models/collection.model"
import { GalleryService } from "@app/services/gallery.service"
import { PaginatedGalleryResponse } from "@app/classes/graphql/gallery/galleryResponse"
import { CollectionItem } from "@app/models/collectionItem.model"
import { GraphQLError } from "graphql/error"
import { CollectionService } from "@app/services/collection.service"
import { Authorization } from "@app/lib/graphql/AuthChecker"
//@ts-ignore
import { CollectionUser } from "@app/models/collectionUser.model"
import { Op } from "sequelize"
import { checkScope } from "@app/lib/auth"
import { GqlError } from "@app/lib/gqlErrors"
import { DeleteUploadInput } from "@app/classes/graphql/gallery/deleteUploadInput"
import { Success } from "@app/classes/graphql/generic/success"
import { UpdateUploadInput } from "@app/classes/graphql/gallery/updateUploadInput"
import { SocketNamespaces } from "@app/classes/graphql/SocketEvents"
import { Star } from "@app/models/star.model"
import {
  StarUploadInput,
  StarUploadResponse
} from "@app/classes/graphql/gallery/star"
import { pubSub } from "@app/lib/graphql/pubsub"
import { CreateUploadEvent } from "@app/classes/graphql/autoCollects/subscriptions/createUploadEvent"
import RateLimit from "@app/lib/graphql/RateLimit"

@Resolver(Upload)
@Service()
export class GalleryResolver {
  constructor(
    private galleryService: GalleryService,
    private userService: UserUtilsService,
    private collectionService: CollectionService
  ) {}

  @RateLimit({
    window: 10,
    max: 20
  })
  @Authorization({
    scopes: ["uploads.view", "collections.view", "starred.view"],
    userOptional: true
  })
  @Query(() => PaginatedGalleryResponse)
  async gallery(
    @Ctx() ctx: Context,
    @Arg("input")
    input: GalleryInput
  ) {
    if (input.type === Type.COLLECTION) {
      if (!input.collectionId && !input.shareLink)
        throw new GraphQLError(
          "Collection ID or ShareLink is required for collection gallery"
        )
      if (input.collectionId && !checkScope("collections.view", ctx.scopes)) {
        throw new GqlError("INVALID_SCOPE")
      }
      const collection = await this.collectionService.getCollectionOrShare(
        input.collectionId || input.shareLink!!,
        ctx.user?.id
      )
      if (!collection)
        throw new GraphQLError(
          "You don't have permission to view this collection"
        )
      input.collectionId = collection.id
    } else if (input.type === Type.AUTO_COLLECT) {
      if (!checkScope("collections.view", ctx.scopes)) {
        throw new GqlError("INVALID_SCOPE")
      }
      if (!input.collectionId)
        throw new GraphQLError(
          "You must specify `collectionId` for AutoCollects."
        )
      const collection = await this.collectionService.getCollectionOrShare(
        input.collectionId,
        ctx.user?.id
      )
      if (!collection)
        throw new GraphQLError(
          "You don't have permission to view this collection"
        )
    } else if (input.type === Type.MQUEUE) {
      if (!ctx.user?.moderator) {
        throw new GqlError("NOT_ADMIN")
      }
    } else if (!ctx.user) {
      throw new GraphQLError("You must be logged in to view the gallery")
    }
    if (
      input.type === Type.PERSONAL &&
      !checkScope("uploads.view", ctx.scopes)
    ) {
      throw new GqlError("INVALID_SCOPE")
    } else if (
      input.type === Type.STARRED &&
      !checkScope("starred.view", ctx.scopes)
    ) {
      throw new GqlError("INVALID_SCOPE")
    }
    // If the filter includes ADMIN_FLAGGED and it is not MQUEUE, throw an error
    if (
      input.filters?.includes(Filter.ADMIN_FLAGGED) &&
      input.type !== Type.MQUEUE
    ) {
      throw new GqlError("NOT_ADMIN")
    }
    const needsExcludedCollections = Boolean(
      ctx.user?.id && input.filters?.includes(Filter.NO_COLLECTION)
    )
    return await this.galleryService.getGalleryV4(
      ctx.user?.id,
      input,
      input.limit || ctx.user?.itemsPerPage || 12,
      needsExcludedCollections
        ? await this.userService.getAttribute(
            ctx.user!.id,
            "excludedCollections"
          )
        : null
    )
  }

  private getCollectionsLoader(ctx: Context) {
    ctx.meta ??= {}
    if (!ctx.meta.galleryCollectionsLoader) {
      const userId = ctx.user!.id
      ctx.meta.galleryCollectionsLoader = new DataLoader<number, Collection[]>(
        async (uploadIds) => {
          const items = await CollectionItem.findAll({
            where: {
              attachmentId: { [Op.in]: [...uploadIds] }
            },
            attributes: ["attachmentId", "collectionId"]
          })
          if (!items.length) {
            return uploadIds.map(() => [])
          }
          const collectionIds = Array.from(
            new Set(items.map((item) => item.collectionId))
          )
          const collections = await Collection.findAll({
            where: {
              id: { [Op.in]: collectionIds },
              [Op.or]: [
                { userId },
                { "$recipient.recipientId$": userId }
              ]
            },
            include: [
              {
                model: CollectionUser,
                as: "recipient",
                attributes: ["recipientId"],
                required: false,
                where: {
                  recipientId: userId
                }
              }
            ]
          })
          const collectionsById = new Map(
            collections.map((collection) => [collection.id, collection])
          )
          const byUploadId = new Map<number, Collection[]>()
          for (const item of items) {
            const collection = collectionsById.get(item.collectionId)
            if (!collection) continue
            const list = byUploadId.get(item.attachmentId)
            if (list) {
              list.push(collection)
            } else {
              byUploadId.set(item.attachmentId, [collection])
            }
          }
          return uploadIds.map((id) => byUploadId.get(id) || [])
        }
      )
    }
    return ctx.meta.galleryCollectionsLoader as DataLoader<number, Collection[]>
  }

  private getStarredLoader(ctx: Context) {
    ctx.meta ??= {}
    if (!ctx.meta.galleryStarredLoader) {
      const userId = ctx.user!.id
      ctx.meta.galleryStarredLoader = new DataLoader<number, Star | null>(
        async (uploadIds) => {
          const stars = await Star.findAll({
            where: {
              userId,
              attachmentId: { [Op.in]: [...uploadIds] }
            }
          })
          const byUploadId = new Map(
            stars.map((star) => [star.attachmentId, star])
          )
          return uploadIds.map((id) => byUploadId.get(id) || null)
        }
      )
    }
    return ctx.meta.galleryStarredLoader as DataLoader<number, Star | null>
  }

  private getUserLoader(ctx: Context) {
    ctx.meta ??= {}
    if (!ctx.meta.galleryUserLoader) {
      ctx.meta.galleryUserLoader = new DataLoader<number, User | null>(
        async (userIds) => {
          const users = await User.findAll({
            where: {
              id: { [Op.in]: [...userIds] }
            },
            attributes: partialUserBase
          })
          const byId = new Map(users.map((user) => [user.id, user]))
          return userIds.map((id) => byId.get(id) || null)
        }
      )
    }
    return ctx.meta.galleryUserLoader as DataLoader<number, User | null>
  }

  @FieldResolver(() => [Collection])
  async collections(@Root() upload: Upload, @Ctx() ctx: Context) {
    if (!ctx.user) return []
    if (upload.collections !== undefined) return upload.collections
    return await this.getCollectionsLoader(ctx).load(upload.id)
  }

  @RateLimit({
    window: 10,
    max: 5
  })
  @Authorization({
    scopes: "uploads.modify"
  })
  @Mutation(() => Success)
  async deleteUploads(
    @Ctx() ctx: Context,
    @Arg("input") input: DeleteUploadInput
  ): Promise<Success> {
    for (const id of input.items) {
      await this.galleryService.deleteUpload(id, ctx.user!!.id)
    }
    return { success: true }
  }

  @Authorization({
    scopes: "uploads.modify"
  })
  @Subscription(() => Int, {
    topics: ({ context }) => {
      return `DELETE_UPLOAD:${context.user!!.id}`
    }
  })
  onDeleteUpload(@Root() id: number) {
    return id
  }

  @RateLimit({
    window: 10,
    max: 5
  })
  @Authorization({
    scopes: "uploads.modify"
  })
  @Mutation(() => Upload)
  async updateUpload(
    @Ctx() ctx: Context,
    @Arg("input", () => UpdateUploadInput) input: UpdateUploadInput
  ) {
    const upload = await Upload.findOne({
      where: {
        id: input.uploadId,
        userId: ctx.user!!.id
      },
      include: [
        {
          model: Collection,
          as: "collections"
        }
      ]
    })
    if (!upload) throw new GqlError("ATTACHMENT_NOT_FOUND")
    await upload.update({
      name: input.name
    })
    pubSub.publish(`UPDATE_UPLOADS:${ctx.user!!.id}`, [upload.toJSON()])
    socket
      .of(SocketNamespaces.GALLERY)
      .to(ctx.user!!.id)
      .emit("update", [upload.toJSON()])
    return upload
  }

  @Authorization({
    scopes: "uploads.modify"
  })
  @Subscription(() => [Upload], {
    topics: ({ context }) => {
      return `UPDATE_UPLOADS:${context.user!!.id}`
    }
  })
  onUpdateUploads(@Root() uploads: Upload[]) {
    return uploads
  }

  @Authorization({
    scopes: "starred.modify"
  })
  @Mutation(() => StarUploadResponse)
  async starUpload(@Ctx() ctx: Context, @Arg("input") input: StarUploadInput) {
    return await this.galleryService.starUpload(input.attachment, ctx.user!!.id)
  }

  @FieldResolver(() => Star)
  async starred(@Root() upload: Upload, @Ctx() ctx: Context) {
    if (!ctx.user?.id) return null
    if (upload.starred !== undefined) return upload.starred
    return await this.getStarredLoader(ctx).load(upload.id)
  }

  @Authorization({
    scopes: "uploads.view"
  })
  @Subscription(() => CreateUploadEvent, {
    topics: ({ context }) => {
      return `CREATE_UPLOAD:${context.user!!.id}`
    },
    filter: ({ payload, context, args }) => {
      if (!args.input) return true
      if (
        args.input.collectionId &&
        !payload.upload.collections?.find(
          (c: Collection) => c.id === args.input.collectionId
        )
      )
        return false
      return args.input.type !== Type.STARRED
    }
  })
  onCreateUpload(
    @Root() uploads: CreateUploadEvent,
    @Arg("input", {
      nullable: true
    })
    input: GalleryInput
  ) {
    return uploads
  }

  @FieldResolver(() => PartialUserBase, { nullable: true })
  async user(@Root() upload: Upload, @Ctx() ctx: Context) {
    if (upload.user !== undefined) return upload.user
    if (!upload.userId) return null
    return await this.getUserLoader(ctx).load(upload.userId)
  }

  @FieldResolver(() => CollectionItem)
  async items(@Root() upload: Upload, @Ctx() ctx: Context) {
    if (upload.items !== undefined) return upload.items
    return await upload.$get(
      "items",
      ctx.dataloader ? { [EXPECTED_OPTIONS_KEY]: ctx.dataloader } : undefined
    )
  }

  @FieldResolver(() => Boolean)
  async flagged(@Root() upload: Upload, @Ctx() ctx: Context) {
    if (!ctx.user?.moderator) return false
    return upload.flagged
  }
}
