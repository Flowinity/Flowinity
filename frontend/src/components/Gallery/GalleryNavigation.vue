<template>
  <v-row>
    <v-col v-if="supports.search">
      <GalleryTextField
        :model-value="search"
        :advanced="!!supports.sort"
        :allow-user="!personal"
        @update:model-value="
          search = $event;
          $emit('update:search', $event);
        "
        @submit="$emit('refreshGallery')"
      />
    </v-col>
    <v-col v-if="supports.sort" cols="12" md="4">
      <v-select
        v-model="sort"
        :items="[]"
        :label="$t('generic.options')"
        item-title="name"
        item-value="internalName"
      >
        <template #no-data>
          <v-list-item v-if="hasChanges" @click="resetOptions">
            <template #prepend>
              <RiRestartLine size="20" class="mr-3" aria-hidden="true" />
            </template>
            {{ $t("gallery.resetOptions") }}
          </v-list-item>
          <overline position="start">
            {{ $t("generic.sortDirection") }}
          </overline>
          <v-list-item
            v-for="item in orderTypes"
            :key="item.internalName"
            :active="order === item.internalName"
            @click="
              order = item.internalName;
              $emit('update:order', order);
              $emit('refreshGallery');
            "
          >
            {{ item.name }}
          </v-list-item>
          <template v-if="supports.sort">
            <overline position="start">
              {{ $t("generic.sort") }}
            </overline>
            <v-list-item
              v-for="item in sortTypes"
              :key="item.internalName"
              :active="sort === item.internalName"
              @click="
                sort = item.internalName;
                $emit('update:sort', sort);
                $emit('refreshGallery');
              "
            >
              {{ item.name }}
            </v-list-item>
          </template>
          <template v-if="supports.filter">
            <overline position="start">{{ $t("generic.filter") }}</overline>
            <v-list-item
              v-for="item in availableFilters"
              :key="item.internalName"
              :active="filter.includes(item.internalName)"
              @click="
                filter.find((f) => f === item.internalName)
                  ? filter.splice(filter.indexOf(item.internalName), 1)
                  : filter.push(item.internalName);
                $emit('update:filter', filter);
                $emit('refreshGallery');
              "
            >
              {{ item.name }}
            </v-list-item>
          </template>
        </template>
        <template #selection>
          <span class="truncate">{{ sortLabel }} · {{ orderLabel }}</span>
          <v-chip v-if="activeFilters.length" class="ml-2" size="x-small">
            {{ activeFilters.length }}
          </v-chip>
        </template>
      </v-select>
    </v-col>
    <v-col
      v-if="supports.upload && !$experiments.experiments.PROGRESSIVE_UI"
      sm="auto"
      align-self="center"
    >
      <tpu-btn block @click="$app.dialogs.upload.value = true">
        <v-icon class="mr-1">mdi-upload</v-icon>
        {{ $t("generic.upload") }}
      </tpu-btn>
    </v-col>
  </v-row>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { RiRestartLine } from "@remixicon/vue";
import { GalleryFilter, GalleryOrder, GallerySort } from "@/gql/graphql";
import GalleryTextField from "@/components/Gallery/GalleryTextField.vue";
import Overline from "@/components/Core/Typography/Overline.vue";

export default defineComponent({
  components: { Overline, GalleryTextField, RiRestartLine },
  props: {
    personal: Boolean,
    initialSearch: { type: String, default: "" },
    initialSort: {
      type: String as () => GallerySort,
      default: GallerySort.CreatedAt
    },
    initialOrder: {
      type: String as () => GalleryOrder,
      default: GalleryOrder.Desc
    },
    initialFilters: {
      type: Array as () => GalleryFilter[],
      default: () => [GalleryFilter.IncludeMetadata]
    },
    supports: {
      type: Object,
      required: false,
      default() {
        return {
          filter: true,
          metadata: true,
          search: true,
          upload: false,
          sort: true
        };
      }
    },
    orderTypes: {
      type: Array as () => {
        name: string;
        internalName: GalleryOrder;
      }[],
      required: false,
      default() {
        return [
          {
            name: "Ascending",
            internalName: GalleryOrder.Asc
          },
          {
            name: "Descending",
            internalName: GalleryOrder.Desc
          },
          {
            name: "Random",
            internalName: GalleryOrder.Random
          }
        ];
      }
    },
    sortTypes: {
      type: Array as () => {
        name: string;
        internalName: GallerySort;
      }[],
      required: false,
      default() {
        return [
          {
            name: "Created at",
            internalName: GallerySort.CreatedAt
          },
          {
            name: "Name",
            internalName: GallerySort.Name
          },
          {
            name: "Size",
            internalName: GallerySort.Size
          }
        ];
      }
    },
    types: {
      type: Array as () => {
        name: string;
        internalName: GalleryFilter;
      }[],
      required: false,
      default() {
        return [
          {
            name: "Search in screenshots",
            internalName: GalleryFilter.IncludeMetadata
          },
          {
            name: "Not collectivized",
            internalName: GalleryFilter.NoCollection
          },
          {
            name: "Images",
            internalName: GalleryFilter.Images
          },
          {
            name: "Videos",
            internalName: GalleryFilter.Videos
          },
          {
            name: "Audio",
            internalName: GalleryFilter.Audio
          },
          {
            name: "Text",
            internalName: GalleryFilter.Text
          },
          {
            name: "Other",
            internalName: GalleryFilter.Other
          },
          {
            name: "Undeletable",
            internalName: GalleryFilter.OnlyUndeletable
          },
          {
            name: "Owned items",
            internalName: GalleryFilter.Owned
          },
          {
            name: "Not owned items",
            internalName: GalleryFilter.Shared
          }
        ];
      }
    }
  },
  emits: [
    "update:filter",
    "update:search",
    "update:metadata",
    "refreshGallery",
    "update:sort",
    "update:order"
  ],
  data() {
    return {
      metadata: true,
      filter: [...this.initialFilters],
      sort: this.initialSort,
      order: this.initialOrder,
      search: this.initialSearch
    };
  },
  watch: {
    initialSearch(val: string) {
      this.search = val;
    },
    initialSort(val: GallerySort) {
      this.sort = val;
    },
    initialOrder(val: GalleryOrder) {
      this.order = val;
    },
    initialFilters: {
      handler(val: GalleryFilter[]) {
        this.filter = [...val];
      },
      deep: true
    }
  },
  computed: {
    sortLabel() {
      return this.sortTypes.find((item) => item.internalName === this.sort)
        ?.name;
    },
    orderLabel() {
      return this.orderTypes.find((item) => item.internalName === this.order)
        ?.name;
    },
    availableFilters() {
      return this.types.filter(
        (item) =>
          !this.personal ||
          ![GalleryFilter.Shared, GalleryFilter.Owned].includes(
            item.internalName
          )
      );
    },
    activeFilters() {
      return this.filter.filter(
        (value) => value !== GalleryFilter.IncludeMetadata
      );
    },
    hasChanges() {
      return (
        this.sort !== GallerySort.CreatedAt ||
        this.order !== GalleryOrder.Desc ||
        this.activeFilters.length > 0 ||
        !this.filter.includes(GalleryFilter.IncludeMetadata)
      );
    }
  },
  methods: {
    resetOptions() {
      this.filter = [GalleryFilter.IncludeMetadata];
      this.sort = GallerySort.CreatedAt;
      this.order = GalleryOrder.Desc;
      this.$emit("update:filter", this.filter);
      this.$emit("update:sort", this.sort);
      this.$emit("update:order", this.order);
      this.$emit("refreshGallery");
    }
  }
});
</script>
