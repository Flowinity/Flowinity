<template>
  <div v-click-outside="closeMenu" class="relative">
    <v-text-field
      id="gallery-search-input"
      :model-value="modelValue"
      :label="$t('generic.search')"
      append-inner-icon="mdi-magnify"
      class="rounded-xl"
      autocomplete="off"
      clearable
      :autofocus="autofocus"
      @update:model-value="updateSearch"
      @click:append-inner="submit()"
      @keydown="onKeyDown"
      @focus="focused = true"
    />
    <v-scroll-y-transition>
      <v-card
        v-if="advanced && focused && (mode || !modelValue)"
        class="search-suggestions"
        color="toolbar"
      >
        <v-container v-if="!mode" class="text-sm">
          <div v-if="allowUser">
            <v-kbd>user:{{ $user.user?.username || "username" }}</v-kbd>
            Filter by user
          </div>
          <div>
            <v-kbd>before:2023-01-01</v-kbd>
            Before a certain date
          </div>
          <div>
            <v-kbd>after:2023-01-01</v-kbd>
            After a certain date
          </div>
          <div>
            <v-kbd>during:2023-01-01..2023-01-31</v-kbd>
            Date range
          </div>
        </v-container>
        <v-list v-else-if="mode === GallerySearchMode.User" density="compact">
          <v-list-item
            v-for="item in items"
            :key="item.value"
            :active="item.value === selectedValue"
            @mouseenter="selectedValue = item.value"
            @click="submit(prefix + item.label)"
          >
            <template #prepend>
              <UserAvatar
                :user="{ username: item.label, avatar: item.image }"
                :size="30"
                class="mr-3"
              />
            </template>
            {{ item.label }}
          </v-list-item>
          <p
            v-if="!items.length"
            class="text-sm text-medium-emphasis px-4 py-2"
          >
            {{ $t("gallery.noResults.title") }}
          </p>
        </v-list>
        <v-date-picker
          v-else
          :key="mode"
          hide-header
          :multiple="mode === GallerySearchMode.During ? 2 : undefined"
          @update:model-value="handleDateUpdate"
        />
      </v-card>
    </v-scroll-y-transition>
  </div>
</template>

<script lang="ts">
import { GallerySearchMode } from "@/gql/graphql";
import { defineComponent } from "vue";
import UserAvatar from "@/components/Users/UserAvatar.vue";

export default defineComponent({
  components: { UserAvatar },
  props: {
    modelValue: {
      type: String,
      required: true
    },
    advanced: { type: Boolean, default: true },
    allowUser: { type: Boolean, default: true },
    autofocus: {
      type: Boolean,
      default: false
    }
  },
  emits: ["update:modelValue", "submit"],
  data() {
    return {
      selectedValue: -1,
      focused: false,
      types: {
        [GallerySearchMode.User]: "user:",
        [GallerySearchMode.Before]: "before:",
        [GallerySearchMode.After]: "after:",
        [GallerySearchMode.During]: "during:"
      }
    };
  },
  computed: {
    GallerySearchMode() {
      return GallerySearchMode;
    },
    items() {
      if (this.mode !== GallerySearchMode.User) return [];
      const query = this.modelValue.slice(this.prefix.length).toLowerCase();
      return this.$user.tracked
        .filter((user) => user.username?.toLowerCase().includes(query))
        .slice(0, 12)
        .map((user) => ({
          label: user.username,
          value: user.id,
          image: user.avatar
        }));
    },
    mode(): GallerySearchMode | undefined {
      if (!this.advanced || /\s/.test(this.modelValue)) return;
      return Object.keys(this.types).find(
        (key) =>
          (this.allowUser || key !== GallerySearchMode.User) &&
          this.modelValue.startsWith(this.types[key])
      ) as GallerySearchMode | undefined;
    },
    prefix() {
      return this.types[this.mode] || "";
    }
  },
  methods: {
    updateSearch(value: string | null) {
      this.selectedValue = -1;
      if (value === null) {
        this.submit("");
        return;
      }
      this.focused = true;
      this.$emit("update:modelValue", value);
    },
    submit(value = this.modelValue) {
      this.$emit("update:modelValue", value);
      this.closeMenu();
      this.$emit("submit");
    },
    onKeyDown(event: KeyboardEvent) {
      if (event.isComposing) return;
      if (event.key === "Escape") {
        this.closeMenu();
        return;
      }
      const items = this.focused ? this.items : [];
      const index = items.findIndex(
        (item) => item.value === this.selectedValue
      );
      if (
        items.length &&
        (event.key === "ArrowDown" || event.key === "ArrowUp")
      ) {
        event.preventDefault();
        const next =
          event.key === "ArrowDown"
            ? index + 1
            : index < 0
            ? items.length - 1
            : index - 1;
        this.selectedValue = items[(next + items.length) % items.length].value;
      } else if (event.key === "Enter") {
        event.preventDefault();
        this.submit(
          index < 0 ? this.modelValue : this.prefix + items[index].label
        );
      } else if (event.key === "Tab") {
        if (index >= 0) {
          event.preventDefault();
          this.$emit(
            "update:modelValue",
            this.prefix + items[index].label + " "
          );
        }
        this.closeMenu();
      }
    },
    closeMenu() {
      this.focused = false;
      this.selectedValue = -1;
    },
    handleDateUpdate(value: unknown) {
      const dates = (Array.isArray(value) ? value : [value]).filter(
        (date): date is Date => date instanceof Date
      );
      if (
        !dates[0] ||
        (this.mode === GallerySearchMode.During && dates.length !== 2)
      )
        return;
      const range = dates
        .map((date) => this.$date(date).format("YYYY-MM-DD"))
        .sort()
        .join("..");
      this.submit(this.prefix + range);
    }
  }
});
</script>

<style scoped>
.search-suggestions {
  position: absolute;
  z-index: 999;
  top: calc(100% - 16px);
  max-height: min(400px, 55vh);
  max-width: 100%;
  overflow: auto;
}
</style>
