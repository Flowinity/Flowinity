import { defineStore } from "pinia";
import { computed, ref, type ComputedRef, type Ref } from "vue";
import { Message } from "@/gql/graphql";
import { useChatStore } from "@/store/chat.store";

function setupMessages(): {
  messages: Ref<Record<number, Message[]>>;
  currentMessages: ComputedRef<Message[] | undefined>;
} {
  const messages = ref<Record<number, Message[]>>({});
  const chatStore = useChatStore();

  const currentMessages = computed(() => {
    return messages.value[chatStore.selectedChatId];
  });

  return {
    messages,
    currentMessages
  };
}

export const useMessagesStore = defineStore("messages", setupMessages);
