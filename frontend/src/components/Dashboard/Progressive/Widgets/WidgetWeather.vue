<template>
  <div v-if="loading" class="flex items-center gap-3 py-2">
    <v-skeleton-loader type="avatar" class="bg-transparent" />
    <div class="flex-1">
      <v-skeleton-loader type="text@2" class="bg-transparent" />
    </div>
  </div>

  <div
    v-else-if="weather?.error || !weather?.location"
    class="flex items-center justify-between text-medium-emphasis py-2"
  >
    <div class="flex items-center gap-2 text-sm">
      <RiCloudOffLine size="20" />
      <span>{{ $t("dashboard.progressive.widgets.weather.unavailable") }}</span>
    </div>
    <tpu-btn size="x-small" variant="text" @click="refresh">
      {{ $t("dashboard.progressive.retry") }}
    </tpu-btn>
  </div>

  <div v-else class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <img
          v-if="weather.icon"
          :src="`https://openweathermap.org/img/wn/${weather.icon}@2x.png`"
          :alt="weather.main || 'Weather icon'"
          class="w-12 h-12 shrink-0"
        />
        <div class="min-w-0">
          <p class="font-semibold text-base truncate">
            {{ weather.location }}
          </p>
          <p class="text-xs text-medium-emphasis capitalize truncate">
            {{ weather.main }}
          </p>
        </div>
      </div>

      <div class="text-right shrink-0">
        <span class="text-xl font-semibold">
          {{ appStore.weatherTemp }}{{ appStore.weatherUnitText }}
        </span>
      </div>
    </div>

    <div class="grid grid-cols-3 gap-2 text-xs">
      <div class="flex flex-col">
        <span class="text-medium-emphasis">
          {{ $t("dashboard.progressive.widgets.weather.feelsLike") }}
        </span>
        <span class="font-medium">
          {{ appStore.convertTemp(weather.feels_like ?? 0)
          }}{{ appStore.weatherUnitText }}
        </span>
      </div>
      <div class="flex flex-col">
        <span class="text-medium-emphasis">
          {{ $t("dashboard.progressive.widgets.weather.humidity") }}
        </span>
        <span class="font-medium">{{ weather.humidity ?? 0 }}%</span>
      </div>
      <div class="flex flex-col">
        <span class="text-medium-emphasis">
          {{ $t("dashboard.progressive.widgets.weather.wind") }}
        </span>
        <span class="font-medium">{{ weather.wind_speed ?? 0 }} m/s</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useAppStore } from "@/store/app.store";
import { RiCloudOffLine } from "@remixicon/vue";

const appStore = useAppStore();
const weather = computed(() => appStore.weather.data);
const loading = ref(appStore.weather.loading);

async function refresh() {
  loading.value = true;
  try {
    await appStore.getWeather();
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (loading.value) refresh();
});
</script>
