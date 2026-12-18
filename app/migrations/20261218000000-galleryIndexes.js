"use strict"

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const indexes = [
      {
        table: "Uploads",
        fields: ["userId", "deletable", "createdAt"],
        name: "uploads_userId_deletable_createdAt"
      },
      {
        table: "Uploads",
        fields: ["userId", "deletable", "type", "createdAt"],
        name: "uploads_userId_deletable_type_createdAt"
      },
      {
        table: "Uploads",
        fields: ["userId", "deletable", "fileSize"],
        name: "uploads_userId_deletable_fileSize"
      },
      {
        table: "CollectionItems",
        fields: ["collectionId", "createdAt"],
        name: "collection_items_collectionId_createdAt"
      },
      {
        table: "CollectionItems",
        fields: ["attachmentId", "collectionId"],
        name: "collection_items_attachmentId_collectionId"
      },
      {
        table: "Stars",
        fields: ["userId", "attachmentId"],
        name: "stars_userId_attachmentId"
      },
      {
        table: "Stars",
        fields: ["userId", "createdAt"],
        name: "stars_userId_createdAt"
      },
      {
        table: "AutoCollectApprovals",
        fields: ["userId", "collectionId"],
        name: "auto_collect_approvals_userId_collectionId"
      }
    ]

    for (const index of indexes) {
      try {
        await queryInterface.addIndex(index.table, index.fields, {
          name: index.name
        })
      } catch (e) {
        if (!String(e?.message || "").includes("Duplicate key name")) {
          throw e
        }
      }
    }
  },

  async down(queryInterface) {
    const indexes = [
      { table: "Uploads", name: "uploads_userId_deletable_createdAt" },
      { table: "Uploads", name: "uploads_userId_deletable_type_createdAt" },
      { table: "Uploads", name: "uploads_userId_deletable_fileSize" },
      {
        table: "CollectionItems",
        name: "collection_items_collectionId_createdAt"
      },
      {
        table: "CollectionItems",
        name: "collection_items_attachmentId_collectionId"
      },
      { table: "Stars", name: "stars_userId_attachmentId" },
      { table: "Stars", name: "stars_userId_createdAt" },
      {
        table: "AutoCollectApprovals",
        name: "auto_collect_approvals_userId_collectionId"
      }
    ]

    for (const index of indexes) {
      try {
        await queryInterface.removeIndex(index.table, index.name)
      } catch {
        // Ignore missing index on rollback
      }
    }
  }
}
