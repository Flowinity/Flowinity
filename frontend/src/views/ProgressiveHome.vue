<template>
  <v-container v-if="userStore.user" class="dashboard py-6">
    <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div class="flex items-center gap-4 min-w-0">
        <UserAvatar :size="48" :user="userStore.user" class="shrink-0" />
        <div class="min-w-0">
          <h1 class="text-xl sm:text-2xl font-medium truncate">
            {{ greeting }},
            <span class="font-semibold">{{ userStore.user.username }}</span>
          </h1>
          <UserBadges :user="userStore.user" class="mt-1" />
        </div>
      </div>

      <div class="flex items-center gap-2 flex-wrap">
        <tpu-btn
          v-if="!editMode"
          color="primary"
          variant="tonal"
          rounded="lg"
          @click="appStore.dialogs.upload.value = true"
        >
          <RiUploadCloud2Line size="18" class="mr-1.5" />
          {{ $t("generic.upload") }}
        </tpu-btn>

        <template v-if="editMode">
          <tpu-btn
            :color="isAmoled ? undefined : 'toolbar'"
            :variant="isAmoled ? 'outlined' : 'flat'"
            rounded="lg"
            :disabled="!availableWidgets.length"
            @click="addDialog = true"
          >
            <RiAddLine size="18" class="mr-1" />
            {{ $t("dashboard.progressive.addWidget") }}
          </tpu-btn>
          <tpu-btn
            :color="isAmoled ? undefined : 'toolbar'"
            :variant="isAmoled ? 'outlined' : 'flat'"
            rounded="lg"
            @click="resetLayout"
          >
            <RiRestartLine size="18" class="mr-1" />
            {{ $t("dashboard.progressive.reset") }}
          </tpu-btn>
          <tpu-btn variant="text" @click="cancelEditing">
            {{ $t("generic.cancel") }}
          </tpu-btn>
          <tpu-btn
            color="primary"
            variant="tonal"
            rounded="lg"
            @click="finishEditing"
          >
            <RiCheckLine size="18" class="mr-1" />
            {{ $t("dashboard.progressive.done") }}
          </tpu-btn>
        </template>

        <tpu-btn
          v-else
          :color="isAmoled ? undefined : 'toolbar'"
          :variant="isAmoled ? 'outlined' : 'flat'"
          rounded="lg"
          @click="startEditing"
        >
          <RiPencilLine size="18" class="mr-1.5" />
          {{ $t("dashboard.progressive.customize") }}
        </tpu-btn>
      </div>
    </div>

    <v-card
      v-if="!layout.length"
      :color="isAmoled ? undefined : 'card'"
      :variant="isAmoled ? 'outlined' : 'flat'"
      elevation="0"
      class="rounded-xl p-8 text-center flex flex-col items-center gap-3"
    >
      <RiLayoutGridLine size="36" class="text-medium-emphasis" />
      <p class="text-base font-medium">
        {{ $t("dashboard.progressive.emptyTitle") }}
      </p>
      <p class="text-sm text-medium-emphasis">
        {{ $t("dashboard.progressive.emptyDescription") }}
      </p>
      <div class="flex flex-wrap justify-center items-center gap-2 mt-2">
        <tpu-btn color="primary" variant="tonal" @click="addDialog = true">
          <RiAddLine size="18" class="mr-1" />
          {{ $t("dashboard.progressive.addWidget") }}
        </tpu-btn>
        <tpu-btn variant="text" @click="resetLayout">
          {{ $t("dashboard.progressive.restoreDefaults") }}
        </tpu-btn>
      </div>
    </v-card>

    <VueDraggable
      v-else
      v-model="layout"
      item-key="id"
      class="widget-grid grid gap-4"
      :animation="200"
      :disabled="!editMode"
      handle=".widget-drag-handle"
    >
      <div
        v-for="(item, index) in resolvedWidgets"
        :key="item.id"
        class="min-w-0"
        :class="{ wide: item.span === 2 }"
      >
        <WidgetContainer
          :widget="item.definition"
          :edit-mode="editMode"
          :show-header="item.definition.showHeader"
          :frameless="item.definition.frameless"
          :col-span="item.span"
          :first="index === 0"
          :last="index === layout.length - 1"
          @move="moveWidget(index, $event)"
          @remove="removeWidget(item.id)"
          @toggle-span="toggleWidgetSpan(item.id)"
        >
          <component :is="item.definition.component" />
        </WidgetContainer>
      </div>
    </VueDraggable>

    <v-dialog v-model="addDialog" max-width="500" scrollable>
      <v-card
        :color="isAmoled ? undefined : 'card'"
        :variant="isAmoled ? 'outlined' : 'flat'"
        :class="['rounded-xl overflow-hidden', { 'bg-surface': isAmoled }]"
      >
        <v-toolbar
          flat
          density="compact"
          :color="isAmoled ? 'surface' : 'toolbar'"
          class="px-3"
        >
          <v-toolbar-title class="text-base font-semibold">
            {{ $t("dashboard.progressive.addWidgetTitle") }}
          </v-toolbar-title>
          <v-spacer />
          <v-btn
            icon
            size="small"
            variant="text"
            :aria-label="$t('generic.close')"
            @click="addDialog = false"
          >
            <RiCloseLine size="18" />
          </v-btn>
        </v-toolbar>

        <v-card-text class="p-4">
          <div
            v-if="!availableWidgets.length"
            class="text-center py-6 text-sm text-medium-emphasis"
          >
            {{ $t("dashboard.progressive.allWidgetsAdded") }}
          </div>

          <v-list v-else lines="two" class="py-0">
            <v-list-item
              v-for="widget in availableWidgets"
              :key="widget.id"
              rounded="lg"
              @click="addWidget(widget.id)"
            >
              <template #prepend>
                <component
                  :is="widget.icon"
                  size="21"
                  class="mr-4 text-medium-emphasis"
                />
              </template>
              <v-list-item-title>{{ $t(widget.nameKey) }}</v-list-item-title>
              <v-list-item-subtitle>
                {{ $t(widget.descriptionKey) }}
              </v-list-item-subtitle>
              <template #append>
                <RiAddLine size="20" class="ml-2 text-primary" />
              </template>
            </v-list-item>
          </v-list>
        </v-card-text>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from "vue";
import { useTheme } from "vuetify";
import { useI18n } from "vue-i18n";
import { VueDraggable } from "vue-draggable-plus";
import {
  RiAddLine,
  RiCheckLine,
  RiCloseLine,
  RiLayoutGridLine,
  RiPencilLine,
  RiRestartLine,
  RiUploadCloud2Line
} from "@remixicon/vue";

import { useUserStore } from "@/store/user.store";
import { useAppStore } from "@/store/app.store";
import UserAvatar from "@/components/Users/UserAvatar.vue";
import UserBadges from "@/components/Users/UserBadges.vue";
import WidgetContainer from "@/components/Dashboard/Progressive/Widgets/WidgetContainer.vue";
import {
  DEFAULT_PROGRESSIVE_LAYOUT,
  loadProgressiveLayout,
  saveProgressiveLayout,
  WIDGET_REGISTRY,
  type ProgressiveLayoutItem,
  type ProgressiveWidgetId
} from "@/components/Dashboard/Progressive/widgets";

const userStore = useUserStore();
const appStore = useAppStore();
const theme = useTheme();
const { t } = useI18n();

const isAmoled = computed(() => theme.global.name.value === "amoled");
const layout = ref<ProgressiveLayoutItem[]>(loadProgressiveLayout());
const editMode = ref(false);
const addDialog = ref(false);

const greeting = computed(() => {
  const hour = new Date().getHours();
  if (hour < 12) return t("dashboard.progressive.greetingMorning");
  if (hour < 18) return t("dashboard.progressive.greetingAfternoon");
  return t("dashboard.progressive.greetingEvening");
});

const widgets = computed(() => {
  if (appStore.site.officialInstance) return WIDGET_REGISTRY;
  return {
    ...WIDGET_REGISTRY,
    news: {
      ...WIDGET_REGISTRY.news,
      nameKey: "dashboard.announcements",
      showHeader: false,
      frameless: true,
      headerLink: undefined
    }
  };
});

const resolvedWidgets = computed(() =>
  layout.value.map((item) => ({
    ...item,
    definition: widgets.value[item.id]
  }))
);

const availableWidgets = computed(() => {
  const activeIds = new Set(layout.value.map((item) => item.id));
  return Object.values(widgets.value).filter(
    (widget) => !activeIds.has(widget.id)
  );
});

let previousLayout: ProgressiveLayoutItem[] = [];

function startEditing() {
  previousLayout = layout.value.map((item) => ({ ...item }));
  editMode.value = true;
}

function cancelEditing() {
  layout.value = previousLayout;
  editMode.value = false;
}

function finishEditing() {
  saveProgressiveLayout(layout.value);
  editMode.value = false;
}

function moveWidget(index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= layout.value.length) return;
  const [item] = layout.value.splice(index, 1);
  layout.value.splice(target, 0, item);
}

function removeWidget(id: ProgressiveWidgetId) {
  layout.value = layout.value.filter((w) => w.id !== id);
}

function toggleWidgetSpan(id: ProgressiveWidgetId) {
  const target = layout.value.find((w) => w.id === id);
  if (!target) return;
  target.span = target.span === 2 ? 1 : 2;
}

function addWidget(id: ProgressiveWidgetId) {
  if (layout.value.some((w) => w.id === id)) return;
  const def = WIDGET_REGISTRY[id];
  layout.value.push({ id, span: def.defaultSpan });
  if (!editMode.value) saveProgressiveLayout(layout.value);
  if (!availableWidgets.value.length || !editMode.value) {
    addDialog.value = false;
  }
}

function resetLayout() {
  layout.value = DEFAULT_PROGRESSIVE_LAYOUT.map((item) => ({ ...item }));
  if (!editMode.value) saveProgressiveLayout(layout.value);
}

onMounted(() => {
  appStore.title = t("dashboard.title");
});
</script>

<style scoped>
.dashboard {
  container-type: inline-size;
  max-width: 1440px;
}
.widget-grid {
  grid-template-columns: minmax(0, 1fr);
}
@container (min-width: 620px) {
  .widget-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .wide {
    grid-column: span 2;
  }
}
@container (min-width: 960px) {
  .widget-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
