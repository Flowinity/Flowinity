<template>
  <v-card-title class="">
    {{ $t("settings.desktop.settings") }}
  </v-card-title>
  <div class="mx-4">
    <v-text-field
      v-model="settings.instance"
      :label="$t('settings.desktop.instance')"
    />
    <tpu-btn class="mt-n4 mb-4" color="red" @click="changeInstance">
      {{ $t("settings.desktop.instanceChange") }}
    </tpu-btn>

    <tpu-switch
      v-model="settings.startup"
      :label="$t('settings.desktop.startup')"
      @update:model-value="updateSettings"
    />
    <tpu-switch
      v-model="settings.startMinimized"
      :label="$t('settings.desktop.startMinimized')"
      @update:model-value="updateSettings"
    />
    <tpu-switch
      v-model="settings.minimizeToTray"
      :label="$t('settings.desktop.minimizeToTray')"
      @update:model-value="updateSettings"
    />
    <tpu-switch
      v-model="settings.desktopNotifications"
      :label="$t('settings.desktop.desktopNotifications')"
      @update:model-value="updateSettings"
    />
    <tpu-switch
      :model-value="
        $app.platform === Platform.LINUX ? false : settings.autoUpdate
      "
      :label="$t('settings.desktop.autoUpdate')"
      :disabled="$app.platform === Platform.LINUX"
      @update:model-value="
        settings.autoUpdate = $event;
        updateSettings();
      "
    />
    <small v-if="$app.platform === Platform.LINUX" class="text-grey">
      {{ $t("settings.desktop.linuxUpdater") }}
    </small>
    <tpu-switch
      v-model="settings.windowBorder"
      :label="$t('settings.desktop.windowBorder')"
      @update:model-value="updateSettings"
    />
    <small class="text-grey">
      {{ $t("settings.desktop.windowBorderDesc") }}
    </small>
    <br />
    <tpu-btn
      color="green"
      variant="tonal"
      class="mt-4"
      v-if="settings.restartRequired"
      @click="restart"
    >
      {{ $t("settings.desktop.restartRequired") }}
    </tpu-btn>
  </div>
  <template v-if="flowshotVersion">
    <v-card-title class="mt-4">
      {{ $t("settings.desktop.flowshot.title") }}
    </v-card-title>
    <tpu-btn
      class="mx-4"
      @click="flowshotLaunch"
      :disabled="!flowshotVersion || flowshotVersion === 'Not installed'"
    >
      {{ $t("settings.desktop.flowshot.launchConfig") }}
    </tpu-btn>

    {{ flowshotVersion || "Not installed" }}
  </template>
  <v-card-title class="mt-4">
    {{ $t("settings.desktop.flowshot2.title") }}
  </v-card-title>
  <tpu-btn class="mx-4" @click="flowshot2Launch">
    {{ $t("settings.desktop.flowshot2.launchConfig") }}
  </tpu-btn>
</template>

<script lang="ts" setup>
import { onMounted, ref } from "vue";
import { IpcChannels } from "@/electron-types/ipc";
import { Platform } from "@/store/app.store";

const settings = ref({
  startup: false,
  minimizeToTray: false,
  desktopNotifications: false,
  autoUpdate: false,
  windowBorder: false,
  restartRequired: false,
  init: false,
  startMinimized: false,
  instance: ""
});

const flowshotVersion = ref("");

function flowshotLaunch() {
  window.electron.ipcRenderer.send(IpcChannels.FLOWSHOT_CONFIGURATOR);
}

function flowshot2Launch() {
  window.electron.ipcRenderer.send(IpcChannels.FLOWSHOT2_CONFIGURATOR);
}

onMounted(() => {
  window.electron.ipcRenderer.send(IpcChannels.GET_SETTINGS);
  window.electron.ipcRenderer.on(IpcChannels.GET_SETTINGS, (event, data) => {
    settings.value = data;
  });

  window.electron.ipcRenderer.send(IpcChannels.FLOWSHOT_VERSION);
  window.electron.ipcRenderer.on(
    IpcChannels.FLOWSHOT_VERSION,
    (event, data) => {
      flowshotVersion.value = data;
    }
  );
});

function updateSettings() {
  window.electron.ipcRenderer.send(
    IpcChannels.SET_SETTINGS,
    JSON.stringify(settings.value)
  );
}

function restart() {
  window.electron.ipcRenderer.send(IpcChannels.RESTART);
}

function changeInstance() {
  window.electron.ipcRenderer.send(
    IpcChannels.CHANGE_INSTANCE,
    settings.value.instance
  );
}
</script>

<style scoped></style>
