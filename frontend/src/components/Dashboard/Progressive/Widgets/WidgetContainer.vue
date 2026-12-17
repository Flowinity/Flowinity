<template>
  <v-card
    :color="isAmoled ? undefined : 'card'"
    :variant="isAmoled ? 'outlined' : 'flat'"
    elevation="0"
    class="widget rounded-xl overflow-hidden d-flex flex-column h-full"
    :class="{
      editing: editMode
    }"
  >
    <v-toolbar
      v-if="editMode || showHeader"
      flat
      density="compact"
      :color="editMode && !isAmoled ? 'toolbar' : 'transparent'"
      class="pl-4 pr-2"
    >
      <slot name="header">
        <div
          class="flex items-center gap-2 min-w-0 flex-1 self-stretch"
          :class="{ 'widget-drag-handle cursor-move': editMode }"
        >
          <RiDraggable
            v-if="editMode"
            size="18"
            class="text-medium-emphasis shrink-0"
          />
          <h2 class="text-base font-semibold truncate">
            {{ $t(widget.nameKey) }}
          </h2>
        </div>

        <template v-if="editMode">
          <v-btn
            icon
            size="x-small"
            :disabled="first"
            :title="$t('dashboard.progressive.moveEarlier')"
            @click="$emit('move', -1)"
          >
            <RiArrowUpLine size="16" />
          </v-btn>
          <v-btn
            icon
            size="x-small"
            :disabled="last"
            :title="$t('dashboard.progressive.moveLater')"
            @click="$emit('move', 1)"
          >
            <RiArrowDownLine size="16" />
          </v-btn>
          <v-btn
            v-if="widget.allowResize"
            icon
            size="x-small"
            variant="text"
            :title="
              colSpan === 2
                ? $t('dashboard.progressive.compactWidth')
                : $t('dashboard.progressive.wideWidth')
            "
            @click="$emit('toggle-span')"
          >
            <RiContractLeftRightLine v-if="colSpan === 2" size="16" />
            <RiExpandLeftRightLine v-else size="16" />
          </v-btn>
          <v-btn
            icon
            size="x-small"
            variant="text"
            color="error"
            :title="$t('dashboard.progressive.removeWidget')"
            @click="$emit('remove')"
          >
            <RiCloseLine size="16" />
          </v-btn>
        </template>
        <template v-else-if="widget.headerLink">
          <tpu-btn
            size="small"
            variant="text"
            :to="widget.headerLink"
            class="text-medium-emphasis shrink-0"
          >
            {{
              widget.headerLinkLabelKey
                ? $t(widget.headerLinkLabelKey)
                : $t("dashboard.progressive.viewAll")
            }}
            <RiArrowRightSLine size="14" class="ml-0.5" />
          </tpu-btn>
        </template>
      </slot>
    </v-toolbar>

    <div v-if="frameless" class="flex-1">
      <slot />
    </div>
    <div v-else class="px-4 pb-4 flex-1" :class="{ 'pt-3': editMode }">
      <slot />
    </div>
  </v-card>
</template>

<script setup lang="ts">
import { computed, type Component } from "vue";
import { useTheme } from "vuetify";
import {
  RiArrowRightSLine,
  RiArrowUpLine,
  RiArrowDownLine,
  RiCloseLine,
  RiContractLeftRightLine,
  RiDraggable,
  RiExpandLeftRightLine
} from "@remixicon/vue";

defineProps<{
  widget: {
    id: string;
    nameKey: string;
    icon?: Component;
    allowResize?: boolean;
    headerLink?: string;
    headerLinkLabelKey?: string;
  };
  editMode: boolean;
  first: boolean;
  last: boolean;
  showHeader?: boolean;
  frameless?: boolean;
  colSpan?: 1 | 2;
}>();

defineEmits<{
  (e: "move", direction: -1 | 1): void;
  (e: "remove"): void;
  (e: "toggle-span"): void;
}>();

const theme = useTheme();
const isAmoled = computed(() => theme.global.name.value === "amoled");
</script>

<style scoped>
.widget {
  container: widget / inline-size;
}
.editing {
  outline: 1px dashed rgba(var(--v-theme-primary), 0.65);
  outline-offset: -1px;
}
</style>
