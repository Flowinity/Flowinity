<template>
  <div>
    <WidgetWeather />
    <v-divider class="my-2" />
    <v-list class="-mx-2 py-0" density="compact">
      <v-list-item
        v-for="stat in activityItems"
        :key="stat.label"
        :to="stat.to"
        :link="true"
        class="px-2"
        rounded="lg"
      >
        <Notifications v-if="!stat.to" />
        <template #prepend>
          <component
            :is="stat.icon"
            size="19"
            class="mr-3"
            :class="stat.highlight ? 'text-primary' : 'text-medium-emphasis'"
          />
        </template>
        <v-list-item-title class="text-sm">{{ stat.label }}</v-list-item-title>
        <template #append>
          <span
            class="text-sm tabular-nums"
            :class="
              stat.highlight
                ? 'text-primary font-semibold'
                : 'text-medium-emphasis'
            "
          >
            {{ stat.count }}
          </span>
        </template>
      </v-list-item>
    </v-list>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import WidgetWeather from "./WidgetWeather.vue";
import Notifications from "@/components/Core/Notifications.vue";
import { useI18n } from "vue-i18n";
import { useUserStore } from "@/store/user.store";
import { useFriendsStore } from "@/store/friends.store";
import { useChatStore } from "@/store/chat.store";
import {
  RiChat1Line,
  RiGroupLine,
  RiNotification3Line,
  RiUserAddLine
} from "@remixicon/vue";

const userStore = useUserStore();
const friendsStore = useFriendsStore();
const chatStore = useChatStore();
const { t } = useI18n();

const activityItems = computed(() => [
  {
    label: t("dashboard.progressive.widgets.activity.unreadMessages"),
    count: chatStore.totalUnread || 0,
    icon: RiChat1Line,
    highlight: (chatStore.totalUnread || 0) > 0,
    to: "/communications"
  },
  {
    label: t("dashboard.progressive.widgets.activity.notifications"),
    count: userStore.unreadNotifications || 0,
    icon: RiNotification3Line,
    highlight: (userStore.unreadNotifications || 0) > 0,
    to: undefined
  },
  {
    label: t("dashboard.progressive.widgets.activity.friendRequests"),
    count: friendsStore.incomingFriends?.length || 0,
    icon: RiUserAddLine,
    highlight: (friendsStore.incomingFriends?.length || 0) > 0,
    to: "/social/incoming"
  },
  {
    label: t("dashboard.progressive.widgets.activity.friends"),
    count: friendsStore.validFriends?.length || 0,
    icon: RiGroupLine,
    highlight: false,
    to: "/social/friends"
  }
]);
</script>
