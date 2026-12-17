<template>
  <div
    v-if="!collections.length"
    class="flex flex-col items-center justify-center py-4 text-center gap-2"
  >
    <RiCollageLine size="28" class="text-medium-emphasis" />
    <span class="text-sm text-medium-emphasis">
      {{ $t("dashboard.progressive.widgets.collections.empty") }}
    </span>
    <tpu-btn size="small" variant="tonal" color="primary" to="/collections">
      {{ $t("dashboard.progressive.widgets.collections.browse") }}
    </tpu-btn>
  </div>

  <v-list v-else class="collections -mx-2 py-0 grid">
    <v-list-item
      v-for="collection in collections"
      :key="collection.id"
      :to="`/collections/${collection.id}`"
      rounded="lg"
      class="px-2"
    >
      <template #prepend>
        <v-avatar rounded="lg" size="40" color="surface" class="mr-3">
          <v-img
            v-if="collection.cover"
            :src="appStore.domain + collection.cover"
            cover
          />
          <RiCollageLine v-else size="20" />
        </v-avatar>
      </template>
      <v-list-item-title class="text-sm font-medium">
        {{ collection.name }}
      </v-list-item-title>
      <v-list-item-subtitle class="text-xs">
        {{
          $t("dashboard.progressive.widgets.collections.itemCount", {
            count: collection.itemCount
          })
        }}
      </v-list-item-subtitle>
      <template v-if="collection.new" #append>
        <v-chip size="x-small" color="primary">{{ $t("generic.new") }}</v-chip>
      </template>
    </v-list-item>
  </v-list>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useCollectionsStore } from "@/store/collections.store";
import { useAppStore } from "@/store/app.store";
import { RiCollageLine } from "@remixicon/vue";

const collectionsStore = useCollectionsStore();
const appStore = useAppStore();

const collections = computed(() =>
  collectionsStore.persistent
    .filter((c) => c.permissionsMetadata.read)
    .slice(0, 4)
    .map((c) => ({
      ...c,
      cover:
        c.avatar || c.banner || c.image || c.preview?.attachment?.attachment
    }))
);
</script>

<style scoped>
@container widget (min-width: 520px) {
  .collections {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
