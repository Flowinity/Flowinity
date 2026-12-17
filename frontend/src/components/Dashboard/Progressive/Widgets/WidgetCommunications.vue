<template>
  <div v-if="loading" class="flex flex-col gap-2">
    <v-skeleton-loader
      v-for="n in 3"
      :key="n"
      type="list-item-avatar"
      class="bg-transparent"
    />
  </div>

  <div
    v-else-if="failed && !recentChats.length"
    class="text-center py-6 text-sm text-medium-emphasis"
    role="alert"
  >
    <p>{{ $t("dashboard.progressive.widgets.communications.error") }}</p>
    <tpu-btn class="mt-2" size="small" @click="loadChats">
      {{ $t("dashboard.progressive.retry") }}
    </tpu-btn>
  </div>
  <div
    v-else-if="!recentChats.length"
    class="flex flex-col items-center justify-center py-4 text-center gap-2"
  >
    <RiChat1Line size="28" class="text-medium-emphasis" />
    <span class="text-sm text-medium-emphasis">
      {{ $t("dashboard.progressive.widgets.communications.empty") }}
    </span>
    <tpu-btn size="small" variant="tonal" color="primary" to="/social">
      {{ $t("dashboard.progressive.widgets.communications.openSocial") }}
    </tpu-btn>
  </div>

  <v-list v-else class="-mx-2 py-0" lines="two">
    <v-list-item
      v-for="{ chat, recipient } in recentChats"
      :key="chat.id"
      :to="`/communications/${chat.association.id}`"
      rounded="lg"
      class="px-2"
      min-height="60"
    >
      <template #prepend>
        <UserAvatar
          :size="38"
          :chat="chat.recipient ? null : chat"
          :user="recipient"
          :status="!!recipient"
          :dot-status="true"
          class="mr-3 inline-flex shrink-0"
        />
      </template>
      <v-list-item-title
        class="text-sm"
        :class="chat.unread ? 'font-semibold' : 'font-medium'"
      >
        {{ chatStore.chatName(chat) }}
      </v-list-item-title>
      <v-list-item-subtitle class="text-xs">
        <span
          v-if="chatStore.getDraft(String(chat.association.id))"
          class="text-primary"
        >
          {{ $t("dashboard.progressive.widgets.communications.draft") }}
        </span>
        <template v-else-if="chat.type === 'direct'">
          {{
            recipient
              ? functions.userStatus(userStore.getStatus(recipient)).text
              : $t("dashboard.progressive.widgets.communications.direct")
          }}
        </template>
        <template v-else>
          {{
            $t("dashboard.progressive.widgets.communications.members", {
              count: chat.usersCount,
              online: chat.onlineCount
            })
          }}
        </template>
      </v-list-item-subtitle>
      <template v-if="chat.unread" #append>
        <v-chip
          size="small"
          color="primary"
          variant="flat"
          class="ml-2"
          :aria-label="
            $t('dashboard.progressive.widgets.communications.unread', {
              count: chat.unread
            })
          "
        >
          {{ chat.unread }}
        </v-chip>
      </template>
    </v-list-item>
  </v-list>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useChatStore } from "@/store/chat.store";
import { useUserStore } from "@/store/user.store";
import UserAvatar from "@/components/Users/UserAvatar.vue";
import functions from "@/plugins/functions";
import { RiChat1Line } from "@remixicon/vue";

const chatStore = useChatStore();
const userStore = useUserStore();
const loading = ref(false);

const recentChats = computed(() =>
  chatStore.chats
    .filter((chat) => chat.association && !chat.association.hidden)
    .slice(0, 5)
    .map((chat) => ({
      chat,
      recipient: chat.recipient && userStore.users[chat.recipient.id]
    }))
);

const failed = ref(false);

async function loadChats() {
  loading.value = true;
  failed.value = false;
  try {
    await chatStore.getChats();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (!chatStore.chats.length) loadChats();
});
</script>
