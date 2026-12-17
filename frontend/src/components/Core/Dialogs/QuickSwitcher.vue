<template>
  <v-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    max-width="400"
  >
    <div class="flex-column d-flex gap-4">
      <v-card class="py-4 px-4 rounded-xl">
        <v-text-field
          v-model="content"
          label="QuickSwitcher"
          autofocus
          @keydown.down.prevent.stop="
            selected >= results.length - 1 ? (selected = 0) : selected++
          "
          @keydown.up.prevent.stop="
            selected <= 0
              ? (selected = Math.max(0, results.length - 1))
              : selected--
          "
          @keydown.enter.prevent.stop="navigate(selected)"
          ref="quickInput"
          class="mb-n4"
        />
        <button
          type="button"
          :aria-expanded="showTips"
          class="text-primary cursor-pointer"
          style="font-size: 9pt; opacity: 0.9"
          @click="showTips = !showTips"
        >
          {{ showTips ? "Hide" : "Show" }} help
        </button>
      </v-card>
      <div key="cards">
        <v-card
          v-for="(result, index) in results"
          :key="result.id ?? result.path"
          tag="button"
          type="button"
          class="d-flex align-center mt-2 py-2 px-4 w-full text-left"
          @focus="selected = index"
          @click="navigate(index)"
          :color="
            selected === index
              ? dark
                ? amoled
                  ? 'toolbar'
                  : ''
                : '#d6d6d6'
              : 'dark'
          "
          @mouseenter="selected = index"
        >
          <component
            v-if="result.icon"
            :is="result.icon"
            style="width: 40px"
            class="mr-4 shrink-0"
          />
          <div class="min-w-0">
            <p class="text-grey truncate" v-if="result.subtitle">
              {{ result.subtitle }}
            </p>
            <span class="block truncate">
              {{ result.name }}
              <span v-if="result.rawName" class="text-grey">
                ({{ result.rawName }})
              </span>
            </span>
          </div>
        </v-card>
        <v-card
          v-if="!results.length"
          role="status"
          class="mt-2 text-center text-medium-emphasis text-sm py-3"
        >
          {{ $t("gallery.noResults.title") }}
        </v-card>
      </div>
      <v-card key="tips" class="mt-2 py-4 px-4" v-if="showTips">
        <div class="d-flex justify-space-between">
          <div class="d-flex flex-column">
            <div>
              <div>
                <v-kbd class="mr-2">#</v-kbd>
                <span>Groups</span>
              </div>
              <div>
                <v-kbd class="mr-2">@</v-kbd>
                <span>Direct Messages</span>
              </div>
              <div>
                <v-kbd class="mr-2">&</v-kbd>
                <span>Collections</span>
              </div>
              <div>
                <v-kbd class="mr-2">!</v-kbd>
                <span>Workspaces</span>
              </div>
              <div>
                <v-kbd class="mr-2">↑</v-kbd>
                <span>Move up</span>
              </div>
              <div>
                <v-kbd class="mr-2">↓</v-kbd>
                <span>Move down</span>
              </div>
              <div>
                <v-kbd class="mr-2">↵</v-kbd>
                <span>Open</span>
              </div>
              <div>
                <v-kbd class="mr-2">ESC</v-kbd>
                <span>Close</span>
              </div>
            </div>
          </div>
          <div>
            <tpu-btn icon @click="showTips = false">
              <v-tooltip location="bottom" activator="parent">
                Close tips
              </v-tooltip>
              <v-icon>mdi-close</v-icon>
            </tpu-btn>
          </div>
        </div>
      </v-card>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import { useAppStore } from "@/store/app.store";
import { computed, h, markRaw, Ref, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useChatStore } from "@/store/chat.store";
import { useCollectionsStore } from "@/store/collections.store";
import UserAvatar from "@/components/Users/UserAvatar.vue";
import { VIcon, VTextField } from "vuetify/components";
import { useUserStore } from "@/store/user.store";
import { useWorkspacesStore } from "@/store/workspaces.store";
import { useTheme } from "vuetify";
import {
  RailMode,
  useProgressiveUIStore,
  type NavigationOption
} from "@/store/progressive.store";
import { RiCollageLine } from "@remixicon/vue";

const selected = ref(0);
const props = defineProps({
  modelValue: Boolean
});
const appStore = useAppStore();
const route = useRoute();
const content = ref("");
const emit = defineEmits(["update:modelValue"]);
const chatStore = useChatStore();
const collectionStore = useCollectionsStore();
const workspaceStore = useWorkspacesStore();
const userStore = useUserStore();
const uiStore = useProgressiveUIStore();
const quickInput = ref<InstanceType<typeof VTextField>>(null);
const showTips = ref(localStorage.getItem("quickSwitcherTips") !== "false");
const theme = useTheme();

const amoled = computed(() => theme.name.value === "amoled");
const dark = computed(() => theme.current.value.dark);

interface HistoryItem {
  path: string;
  count: number;
}

const history: Ref<HistoryItem[]> = ref(
  JSON.parse(localStorage.getItem("quickSwitcherHistory") || "[]")
);

const flattenedOptions = computed(() =>
  Object.values<NavigationOption>(uiStore.lookupNav)
    .filter((item) => !item.path.startsWith("/communications"))
    .map((item) => ({
      name: item.name,
      path: item.path,
      subtitle: uiStore.lookupNav[item.parentPath]?.name || item.rail?.name,
      icon: item.icon
    }))
);

const options = computed<SwitcherResult[]>(() => {
  const counts = new Map(history.value.map((item) => [item.path, item.count]));
  return [
    ...flattenedOptions.value,
    ...chatStore.chats
      .filter((chat) => chat.association)
      .map((chat) => {
        return {
          name: chatStore.chatName(chat),
          rawName:
            chat.recipient &&
            chatStore.chatName(chat) !==
              userStore.users[chat.recipient.id]?.username
              ? userStore.users[chat.recipient.id]?.username
              : null,
          subtitle: chat.recipient ? "Direct Message" : "Group",
          path: `/communications/${chat.association?.id}`,
          id: `chat-${chat.id}`,
          shortCode: chat.recipient ? "@" : "#",
          icon: markRaw(
            h(UserAvatar, {
              chat: chat.recipient ? null : chat,
              user: userStore.users[chat.recipient?.id] || chat.recipient,
              size: 40,
              status: true,
              dotStatus: true
            })
          )
        };
      })
      .sort((a, b) => {
        return Number(b.shortCode === "@") - Number(a.shortCode === "@");
      }),
    ...collectionStore.persistent.map((collection) => {
      return {
        name: collection.name,
        path: `/collections/${collection.id}`,
        id: `collection-${collection.id}`,
        subtitle: "Collection",
        shortCode: "&",
        icon: markRaw(
          collection.avatar
            ? h(UserAvatar, {
                user: {
                  avatar: collection.avatar,
                  username: collection.name
                },
                username: collection.name
              })
            : markRaw(RiCollageLine)
        )
      };
    }),
    ...workspaceStore.items.map((workspace) => {
      return {
        name: workspace.name,
        workspaceId: workspace.id,
        path: `/workspaces/${workspace.id}`,
        id: `workspace-${workspace.id}`,
        subtitle: "Workspace",
        shortCode: "!",
        icon: markRaw(
          h(VIcon, {
            size: 25,
            icon: "mdi-folder-account",
            color: dark.value ? "white" : "black"
          })
        )
      };
    })
  ].sort((a, b) => {
    return (counts.get(b.path) || 0) - (counts.get(a.path) || 0);
  });
});

interface SwitcherResult {
  name: string;
  path: string;
  icon: NavigationOption["icon"];
  subtitle?: string;
  rawName?: string;
  shortCode?: string;
  workspaceId?: number;
  id?: string | number;
}

const results = computed<SwitcherResult[]>(() => {
  if (!props.modelValue) return [];
  const query = content.value.trim().toLowerCase();
  const matches: SwitcherResult[] = [];
  if (!query && appStore.lastRoute && appStore.lastRoute !== route.path) {
    matches.push({
      icon: markRaw(
        h(VIcon, {
          size: 25,
          icon: "mdi-arrow-left",
          color: dark.value ? "white" : "black"
        })
      ),
      name: "Go back",
      path: appStore.lastRoute,
      subtitle: appStore.lastRoute,
      id: -1
    });
  }
  const prefix = ["@", "#", "&", "!"].includes(query[0]) ? query[0] : "";
  const term = query.slice(prefix.length).trim();
  for (const item of options.value) {
    if (prefix && item.shortCode !== prefix) continue;
    if (!query && item.path === matches[0]?.path) continue;
    if (
      term &&
      !item.name?.toLowerCase().includes(term) &&
      !item.rawName?.toLowerCase().includes(term) &&
      !(prefix && item.subtitle?.toLowerCase().includes(term))
    )
      continue;
    matches.push(item);
    if (matches.length === 5) break;
  }
  return matches;
});

watch(
  () => route.path,
  (_, val) => {
    appStore.lastRoute = val;
  }
);

watch(
  () => props.modelValue,
  () => {
    content.value = "";
    selected.value = 0;
  }
);

watch(
  () => content.value,
  () => {
    selected.value = 0;
  }
);

const router = useRouter();
function navigate(index: number) {
  const nav = results.value[index];
  if (!nav) return;
  emit("update:modelValue", false);
  if (nav.workspaceId) {
    workspaceStore.selectWorkspace(nav.workspaceId);
    appStore.railMode = "workspaces";
    appStore.workspaceDrawer = true;
    uiStore.navigationMode = RailMode.WORKSPACES;
    router.push("/workspaces");
  } else if (nav.path) {
    router.push(nav.path);
  }
  if (!nav.path || nav.id === -1) return;
  history.value = [
    ...history.value.filter((item) => item.path !== nav.path),
    {
      path: nav.path,
      count:
        (history.value.find((item) => item.path === nav.path)?.count || 0) + 1
    }
  ]
    .sort((a, b) => b.count - a.count)
    .slice(0, 25);
}

watch(
  () => history.value,
  () => {
    // max store of 25 by weight
    localStorage.setItem("quickSwitcherHistory", JSON.stringify(history.value));
  }
);

function onUnhandledKeydown(e) {
  if (!quickInput.value || e.key.length !== 1 || e.key === " ") return;
  if (
    e.target.tagName !== "INPUT" &&
    e.target.tagName !== "TEXTAREA" &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    e.key !== "Tab"
  ) {
    const el = quickInput.value.$el;
    const input = el.querySelector(
      "input:not([type=hidden]),textarea:not([type=hidden])"
    );
    input.focus();
  }
}

watch(
  () => props.modelValue,
  (val, _, onCleanup) => {
    if (!val) return;
    document.addEventListener("keydown", onUnhandledKeydown);
    onCleanup(() =>
      document.removeEventListener("keydown", onUnhandledKeydown)
    );
  },
  { immediate: true }
);

watch(
  () => showTips.value,
  (val) => {
    localStorage.setItem("quickSwitcherTips", val.toString());
  }
);
</script>

<style scoped>
.quickswitch-move,
.quickswitch-enter-active,
.quickswitch-leave-active {
  transition: all 0.2s;
}

.quickswitch-enter-from,
.quickswitch-leave-to {
  opacity: 0;
  transform: translateX(30px);
}

.slide-x-transition-leave-active {
  transform: translatex(-100%);
}
</style>
