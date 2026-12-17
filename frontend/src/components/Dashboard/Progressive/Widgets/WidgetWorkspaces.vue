<template>
  <div v-if="loading" class="flex flex-col gap-2">
    <v-skeleton-loader
      v-for="n in 3"
      :key="n"
      type="list-item"
      class="bg-transparent"
    />
  </div>

  <div
    v-else-if="!recentNotes.length && !workspaces.length"
    class="flex flex-col items-center justify-center py-4 text-center gap-2"
  >
    <RiFileTextLine size="28" class="text-medium-emphasis" />
    <span class="text-sm text-medium-emphasis">
      {{ $t("dashboard.progressive.widgets.workspaces.empty") }}
    </span>
    <tpu-btn size="small" variant="tonal" color="primary" to="/workspaces">
      {{ $t("dashboard.progressive.widgets.workspaces.openWorkspaces") }}
    </tpu-btn>
  </div>

  <v-list v-else class="-mx-2 py-0">
    <v-list-item
      v-for="note in recentNotes"
      :key="note.id"
      rounded="lg"
      class="px-2"
      :to="`/workspaces/notes/${note.id}`"
    >
      <template #prepend>
        <RiFileTextLine size="20" class="mr-3 text-medium-emphasis" />
      </template>
      <v-list-item-title class="text-sm font-medium">
        {{
          note.name ||
          $t("dashboard.progressive.widgets.workspaces.noteFallback", {
            id: note.id
          })
        }}
      </v-list-item-title>
      <v-list-item-subtitle class="text-xs">
        <template v-if="note.folder?.name">{{ note.folder.name }} ·</template>
        {{ $date(note.updatedAt).fromNow() }}
      </v-list-item-subtitle>
    </v-list-item>
    <template v-if="!recentNotes.length">
      <v-list-item
        v-for="workspace in workspaces"
        :key="workspace.id"
        rounded="lg"
        class="px-2"
        to="/workspaces"
      >
        <template #prepend>
          <RiBookletLine size="20" class="mr-3 text-medium-emphasis" />
        </template>
        <v-list-item-title class="text-sm">
          {{ workspace.name }}
        </v-list-item-title>
      </v-list-item>
    </template>
  </v-list>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useWorkspacesStore } from "@/store/workspaces.store";
import { RiBookletLine, RiFileTextLine } from "@remixicon/vue";

const workspacesStore = useWorkspacesStore();
const loading = ref(false);

const recentNotes = computed(() => workspacesStore.recentOverall.slice(0, 4));
const workspaces = computed(() => (workspacesStore.items || []).slice(0, 4));

onMounted(async () => {
  if (!workspacesStore.recent.length) {
    loading.value = true;
    try {
      await Promise.allSettled([
        workspacesStore.getRecent(),
        !workspacesStore.items.length && workspacesStore.getWorkspaces()
      ]);
    } finally {
      loading.value = false;
    }
  }
});
</script>
