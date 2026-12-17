<template>
  <AnnouncementsWidget v-if="!appStore.site.officialInstance" />
  <v-card
    v-else-if="item"
    :to="`/news/${item.id}`"
    :color="isAmoled ? undefined : 'toolbar'"
    :variant="isAmoled ? 'outlined' : 'flat'"
    elevation="0"
    class="news rounded-xl overflow-hidden"
  >
    <v-img v-if="item.image" :src="item.image" class="news-image" cover />
    <div class="p-4 flex flex-col justify-between gap-3 flex-1 min-w-0">
      <div>
        <p class="text-xs text-medium-emphasis mb-1">
          {{ $date(item.createdAt).format("Do of MMMM YYYY") }}
        </p>
        <p class="text-base font-semibold leading-snug line-clamp-2">
          {{ item.title }}
        </p>
        <p
          v-if="item.description"
          class="text-sm text-medium-emphasis mt-1 line-clamp-2"
        >
          {{ item.description }}
        </p>
      </div>
      <div class="flex items-center text-xs font-medium text-primary">
        {{ $t("dashboard.progressive.widgets.news.readMore") }}
        <RiArrowRightSLine size="14" class="ml-0.5" />
      </div>
    </div>
  </v-card>
  <p v-else class="text-sm text-medium-emphasis py-6 text-center">
    {{ $t("dashboard.progressive.widgets.news.empty") }}
  </p>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useTheme } from "vuetify";
import { RiArrowRightSLine } from "@remixicon/vue";
import { useAppStore } from "@/store/app.store";
import { useAnnouncementsStore } from "@/store/announcements.store";
import AnnouncementsWidget from "@/components/Dashboard/AnnouncementsWidget.vue";

const appStore = useAppStore();
const announcementsStore = useAnnouncementsStore();
const theme = useTheme();
const isAmoled = computed(() => theme.global.name.value === "amoled");
const item = computed(() => announcementsStore.mainPageAnnouncement);
</script>

<style scoped>
.news {
  display: flex;
  flex-direction: column;
}
.news-image {
  flex: 0 0 144px;
  min-width: 0;
}
@container widget (min-width: 520px) {
  .news {
    flex-direction: row;
  }
  .news-image {
    flex-basis: 176px;
  }
}
</style>
