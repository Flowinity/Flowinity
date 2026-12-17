<template>
  <div
    class="shortcuts grid grid-cols-2 gap-2 rounded-lg"
    :class="{ dragging: isDragging }"
    @dragover.prevent="isDragging = true"
    @dragleave.prevent="isDragging = false"
    @drop.prevent="handleDrop"
  >
    <tpu-btn
      v-for="item in quickAccess"
      :key="item.title"
      :to="item.to"
      :color="item.primary ? 'primary' : isAmoled ? undefined : 'toolbar'"
      :variant="item.primary ? 'tonal' : isAmoled ? 'outlined' : 'flat'"
      block
      height="72"
      rounded="lg"
      class="px-1"
      @click="item.action?.()"
    >
      <div class="flex flex-col items-center justify-center gap-1.5">
        <component :is="item.icon" size="20" />
        <span class="text-xs font-medium">{{ item.title }}</span>
      </div>
    </tpu-btn>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useTheme } from "vuetify";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store/app.store";
import {
  RiChat1Line,
  RiCollageLine,
  RiFileTextLine,
  RiImage2Line,
  RiStarLine,
  RiUploadCloud2Line
} from "@remixicon/vue";

const { t } = useI18n();
const appStore = useAppStore();
const theme = useTheme();
const isAmoled = computed(() => theme.global.name.value === "amoled");
const isDragging = ref(false);

const quickAccess = computed(() => [
  {
    title: t("dashboard.progressive.widgets.quick.upload"),
    icon: RiUploadCloud2Line,
    primary: true,
    action: () => {
      appStore.dialogs.upload.value = true;
    }
  },
  {
    title: t("dashboard.progressive.widgets.quick.myFiles"),
    icon: RiImage2Line,
    to: "/files"
  },
  {
    title: t("dashboard.progressive.widgets.quick.starred"),
    icon: RiStarLine,
    to: "/starred"
  },
  {
    title: t("dashboard.progressive.widgets.quick.collections"),
    icon: RiCollageLine,
    to: "/collections"
  },
  {
    title: t("dashboard.progressive.widgets.quick.socialHub"),
    icon: RiChat1Line,
    to: "/social"
  },
  {
    title: t("dashboard.progressive.widgets.quick.workspaces"),
    icon: RiFileTextLine,
    to: "/workspaces"
  }
]);

function handleDrop(e: DragEvent) {
  isDragging.value = false;
  const files = e.dataTransfer?.files;
  if (!files || !files.length) return;
  appStore.dialogs.upload.files = [...files];
  appStore.dialogs.upload.value = true;
}
</script>

<style scoped>
.dragging {
  outline: 2px solid rgb(var(--v-theme-primary));
}
@container widget (min-width: 360px) {
  .shortcuts {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
