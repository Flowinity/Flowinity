<template>
  <GraphWidget
    :gold="userStore.gold"
    :user="true"
    :height="240"
    :card-height="350"
    class="bg-transparent"
    elevation="0"
  />
</template>

<script setup lang="ts">
import { useUserStore } from "@/store/user.store";
import GraphWidget from "@/components/Dashboard/GraphWidget.vue";

const userStore = useUserStore();
</script>
