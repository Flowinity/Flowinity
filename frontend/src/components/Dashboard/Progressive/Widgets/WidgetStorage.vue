<template>
  <div class="flex flex-col gap-3 pt-1">
    <div class="flex items-baseline justify-between gap-2">
      <div>
        <span class="text-2xl font-semibold tabular-nums">{{ quota }}%</span>
        <span class="text-xs text-medium-emphasis ml-1.5">
          {{ $t("dashboard.progressive.widgets.storage.used") }}
        </span>
      </div>
      <v-chip
        size="small"
        :color="userStore.gold ? 'gold' : 'primary'"
        variant="tonal"
      >
        {{
          userStore.user?.plan?.name ||
          $t("dashboard.progressive.widgets.storage.standardPlan")
        }}
      </v-chip>
    </div>

    <v-progress-linear
      :color="quota >= 80 ? functions.calculateColorQuota(quota) : 'primary'"
      :model-value="quota"
      height="8"
      rounded="pill"
    />

    <div
      class="flex flex-wrap gap-1 items-center justify-between text-xs text-medium-emphasis"
    >
      <span>{{ used }} / {{ max }}</span>
      <span>
        {{ remaining }} {{ $t("dashboard.progressive.widgets.storage.free") }}
      </span>
    </div>

    <section v-if="largestFiles.length">
      <v-divider class="mb-3" />
      <h3 class="text-sm font-medium">
        {{ $t("dashboard.progressive.widgets.storage.largest") }}
      </h3>
      <v-list density="compact" class="-mx-2 py-0">
        <v-list-item
          v-for="item in largestFiles"
          :key="item.id"
          rounded="lg"
          class="px-2"
          :href="'/' + item.attachment"
          target="_blank"
          rel="noopener noreferrer"
        >
          <template #prepend>
            <RiFile3Line class="mr-2 text-medium-emphasis" size="16" />
          </template>
          <v-list-item-title
            class="text-sm"
            :title="item.name || item.originalFilename || item.attachment"
          >
            {{ item.name || item.originalFilename || item.attachment }}
          </v-list-item-title>
          <template #append>
            <span class="ml-2 text-xs text-medium-emphasis tabular-nums">
              {{ functions.fileSize(item.fileSize) }}
            </span>
          </template>
        </v-list-item>
      </v-list>
    </section>
    <div class="flex items-center justify-between pt-1">
      <tpu-btn size="small" variant="text" to="/files" class="px-1">
        {{ $t("dashboard.progressive.widgets.storage.manageFiles") }}
      </tpu-btn>
      <tpu-btn
        v-if="!userStore.gold"
        size="small"
        variant="tonal"
        color="primary"
        to="/credits"
      >
        {{ $t("dashboard.progressive.widgets.storage.upgrade") }}
      </tpu-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { RiFile3Line } from "@remixicon/vue";
import { useQuery } from "@vue/apollo-composable";
import { GalleryQuery } from "@/graphql/gallery/gallery.graphql";
import {
  GalleryOrder,
  GallerySort,
  GalleryType,
  type GalleryQuery as GalleryResult
} from "@/gql/graphql";
import { useUserStore } from "@/store/user.store";
import functions from "@/plugins/functions";

const userStore = useUserStore();
const { result, refetch } = useQuery<GalleryResult>(
  GalleryQuery,
  {
    input: {
      page: 1,
      limit: 3,
      sort: GallerySort.Size,
      order: GalleryOrder.Desc,
      type: GalleryType.Personal
    }
  },
  { fetchPolicy: "cache-and-network" }
);
const largestFiles = computed(() => result.value?.gallery.items ?? []);

const usedBytes = computed(() => userStore.user?.quota || 0);
watch(usedBytes, () => refetch());
const maxBytes = computed(() => userStore.user?.plan?.quotaMax || 0);

const quota = computed(() => {
  if (!maxBytes.value) return 0;
  return Math.min(100, Math.round((usedBytes.value / maxBytes.value) * 100));
});

const used = computed(() => functions.fileSize(usedBytes.value));
const max = computed(() => functions.fileSize(maxBytes.value));
const remaining = computed(() =>
  functions.fileSize(Math.max(0, maxBytes.value - usedBytes.value))
);
</script>
