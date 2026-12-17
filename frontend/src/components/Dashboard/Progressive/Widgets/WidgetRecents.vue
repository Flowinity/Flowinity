<template>
  <div v-if="loading && !items.length" class="uploads">
    <v-skeleton-loader
      v-for="n in 6"
      :key="n"
      type="image"
      height="144"
      class="rounded-lg bg-transparent"
    />
  </div>

  <div
    v-else-if="error && !items.length"
    class="text-center py-6 text-sm text-medium-emphasis"
    role="alert"
  >
    <p>{{ $t("dashboard.progressive.widgets.recents.error") }}</p>
    <tpu-btn class="mt-2" size="small" @click="refetch()">
      {{ $t("dashboard.progressive.retry") }}
    </tpu-btn>
  </div>
  <div
    v-else-if="!items.length"
    class="flex flex-col items-center justify-center py-6 text-center gap-3"
  >
    <RiImage2Line size="32" class="text-medium-emphasis" />
    <div class="text-sm text-medium-emphasis">
      {{ $t("dashboard.progressive.widgets.recents.empty") }}
    </div>
    <tpu-btn
      size="small"
      color="primary"
      variant="tonal"
      @click="appStore.dialogs.upload.value = true"
    >
      <RiUploadCloud2Line size="16" class="mr-1.5" />
      {{ $t("dashboard.progressive.widgets.recents.uploadFirst") }}
    </tpu-btn>
  </div>

  <div v-else class="uploads">
    <div v-for="item in items" :key="item.id" class="relative min-w-0">
      <a
        :href="'/' + item.attachment"
        target="_blank"
        rel="noopener noreferrer"
        class="block rounded-lg file-link"
        :title="item.name || item.originalFilename || item.attachment"
      >
        <div
          class="preview rounded-lg overflow-hidden flex items-center justify-center text-medium-emphasis"
        >
          <v-img
            v-if="item.type === 'image' && item.fileSize <= 12582912"
            :src="appStore.domain + item.attachment"
            cover
            height="100%"
          >
            <template #error>
              <div class="h-full flex items-center justify-center">
                <RiImage2Line size="28" />
              </div>
            </template>
          </v-img>
          <RiImage2Line v-else-if="item.type === 'image'" size="28" />
          <RiVideoLine v-else-if="item.type === 'video'" size="28" />
          <RiMusic2Line v-else-if="item.type === 'audio'" size="28" />
          <RiFile3Line v-else size="28" />
        </div>
        <div class="pt-1.5 pr-9">
          <p class="text-sm font-medium truncate">
            {{ item.name || item.originalFilename || item.attachment }}
          </p>
          <p class="text-xs text-medium-emphasis truncate">
            {{ functions.fileSize(item.fileSize) }}
          </p>
        </div>
      </a>
      <v-btn
        icon
        size="small"
        variant="text"
        class="copy-link text-medium-emphasis"
        :aria-label="
          $t('dashboard.progressive.widgets.recents.copyLink') +
          ' · ' +
          item.attachment
        "
        :title="$t('dashboard.progressive.widgets.recents.copyLink')"
        @click="copyLink(item.attachment)"
      >
        <RiLink size="16" />
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useQuery, useSubscription } from "@vue/apollo-composable";
import { UploadsSubscription } from "@/graphql/gallery/subscriptions/createUploads.graphql";
import { GalleryQuery } from "@/graphql/gallery/gallery.graphql";
import {
  GalleryOrder,
  GallerySort,
  GalleryType,
  type GalleryQuery as GalleryQueryResult
} from "@/gql/graphql";
import { useAppStore } from "@/store/app.store";
import { useUserStore } from "@/store/user.store";
import functions from "@/plugins/functions";
import { useToast } from "vue-toastification";
import {
  RiFile3Line,
  RiImage2Line,
  RiLink,
  RiMusic2Line,
  RiUploadCloud2Line,
  RiVideoLine
} from "@remixicon/vue";

const appStore = useAppStore();
const toast = useToast();
const userStore = useUserStore();
const { t } = useI18n();
const { result, loading, error, refetch } = useQuery<GalleryQueryResult>(
  GalleryQuery,
  {
    input: {
      page: 1,
      limit: 6,
      sort: GallerySort.CreatedAt,
      order: GalleryOrder.Desc,
      type: GalleryType.Personal
    }
  },
  { fetchPolicy: "cache-and-network" }
);
const items = computed(() => result.value?.gallery.items ?? []);
const uploads = useSubscription(
  UploadsSubscription,
  {},
  { context: { noToast: true } }
);
uploads.onResult(({ data }) => {
  if (data?.onCreateUpload) refetch();
});

async function copyLink(attachment: string) {
  const domain = userStore.user?.domain?.domain;
  const url = domain
    ? `https://${domain}/i/${attachment}`
    : appStore.domain + attachment;
  try {
    await navigator.clipboard.writeText(url);
    toast.success(t("generic.copied"));
  } catch {
    toast.error(t("dashboard.progressive.widgets.recents.copyError"));
  }
}
</script>

<style scoped>
.uploads {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
@container widget (min-width: 520px) {
  .uploads {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.preview {
  height: clamp(90px, 15cqw, 130px);
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.file-link {
  color: inherit;
}
.file-link:focus-visible .preview {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 1px;
}
.copy-link {
  position: absolute;
  bottom: 0;
  right: 0;
}
</style>
