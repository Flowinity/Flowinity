<template>
  <dl class="stats grid grid-cols-2 gap-4 py-2">
    <div v-for="item in statItems" :key="item.label" class="min-w-0">
      <dt class="text-xs text-medium-emphasis">{{ item.label }}</dt>
      <dd
        class="text-xl font-semibold tabular-nums truncate"
        :title="item.value"
      >
        {{ item.value }}
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store/app.store";
import functions from "@/plugins/functions";

const appStore = useAppStore();
const { t } = useI18n();

const stats = computed(() => appStore.site?.stats);

const statItems = computed(() => [
  {
    label: t("stats.uploads"),
    value: stats.value?.uploads?.toLocaleString() || "0"
  },
  {
    label: t("stats.usage"),
    value: functions.fileSize(stats.value?.usage || 0)
  },
  {
    label: t("stats.collections"),
    value: stats.value?.collections?.toLocaleString() || "0"
  },
  {
    label: t("stats.users"),
    value: stats.value?.users?.toLocaleString() || "0"
  },
  {
    label: t("stats.messages"),
    value: stats.value?.messages?.toLocaleString() || "0"
  },
  {
    label: t("stats.chats"),
    value: stats.value?.chats?.toLocaleString() || "0"
  }
]);
</script>

<style scoped>
@container widget (min-width: 450px) {
  .stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
