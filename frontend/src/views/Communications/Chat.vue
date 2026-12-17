<template>
  <keep-alive :max="Number($experiments.experiments.CHAT_CACHING) || 0">
    <component v-if="chatId" :is="ChatV2" :key="chatId" :chat-id="chatId" />
  </keep-alive>
  <teleport
    v-if="
      $experiments.experiments.PROGRESSIVE_UI &&
      chatId &&
      $chat.isReady === chatId &&
      $ui.ready
    "
    to="#appbar-options"
  >
    <accessible-transition mode="out-in" name="slide-up" appear>
      <div class="flex gap-2">
        <tpu-btn
          v-if="$experiments.experiments.PINNED_MESSAGES"
          icon
          size="small"
        >
          <Pins />
          <RiPushpin2Line class="action-bar-item" />
        </tpu-btn>
        <tpu-btn
          icon
          size="small"
          @click="$chat.search.value = !$chat.search.value"
        >
          <RiSearchLine class="action-bar-item" />
        </tpu-btn>
        <tpu-btn
          icon
          size="small"
          @click="$chat.memberSidebarShown = !$chat.memberSidebarShown"
        >
          <RiUserLine
            class="action-bar-item"
            v-if="!$chat.memberSidebarShown"
          />
          <RiUserFill class="action-bar-item" v-else />
        </tpu-btn>
      </div>
    </accessible-transition>
  </teleport>
</template>

<script lang="ts" setup>
import { computed, watch } from "vue";
import { useRoute } from "vue-router";
import { useChatStore } from "@/store/chat.store";
import ChatV2 from "@/views/Communications/ChatV2.vue";
import Pins from "@/components/Communications/Menus/Pins.vue";
import AccessibleTransition from "@/components/Core/AccessibleTransition.vue";
import {
  RiPushpin2Line,
  RiSearchLine,
  RiUserFill,
  RiUserLine
} from "@remixicon/vue";

const route = useRoute();
const chat = useChatStore();
const chatId = computed(() => Number(route.params.chatId) || 0);

// The router can finish resolving a deep link before the application mounts.
watch(
  chatId,
  (id, _, onCleanup) => {
    if (!id) return;
    onCleanup(() => chat.closeChat(id));
    void chat.setChat(id);
  },
  { immediate: true }
);
</script>

<style scoped></style>
