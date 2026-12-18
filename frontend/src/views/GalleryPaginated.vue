<template>
  <v-container>
    <GalleryNavigation
      :supports="
        supports || {
          filter: true,
          metadata: true,
          search: true,
          upload: true,
          sort: true
        }
      "
      :types="filterTypes"
      @refresh-gallery="applyOptions"
      :personal="type === GalleryType.Personal"
      :initial-search="show.search"
      :initial-sort="show.sort"
      :initial-order="show.order"
      :initial-filters="show.selected"
      @update:show="show = $event"
      v-model:search="show.search"
      @update:filter="
        show.selected = $event;
        page = 1;
      "
      @update:metadata="
        show.metadata = $event;
        page = 1;
      "
      @update:sort="
        show.sort = $event;
        page = 1;
      "
      @update:order="
        show.order = $event;
        page = 1;
      "
    />
    <div v-if="loadFailed" role="alert" class="text-center py-10">
      <p class="text-medium-emphasis">{{ $t("gallery.loadFailed") }}</p>
      <tpu-btn class="mt-3" variant="tonal" @click="getGallery()">
        {{ $t("generic.retry") }}
      </tpu-btn>
    </div>
    <component
      v-else
      :is="
        $experiments.experiments.GALLERY_INFINITE_SCROLL
          ? 'GalleryCoreInfinite'
          : 'GalleryCore'
      "
      :items="gallery"
      :page="page"
      :loading="loading"
      :random-attachment-loading="randomLoading"
      :supports="
        supports || {
          multiSelect: true,
          randomAttachment: true,
          permissions: {
            read: true,
            write: true,
            configure: true
          }
        }
      "
      :searched="show.searched"
      @delete="deleteItem"
      @refresh="getGallery()"
      @remove="removeItemFromCollection($event.item, $event.collection)"
      @updateItem="updateItem"
      @page-change="$router.push(`${path}/${$event}`)"
      @random-attachment="randomAttachment"
    >
      <template v-for="(_, name) in $slots" v-slot:[name]="slotData">
        <slot :name="name" v-bind="slotData" />
      </template>
    </component>
  </v-container>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import GalleryCoreInfinite from "@/components/Gallery/GalleryCoreInfinite.vue";
import GalleryCore from "@/components/Gallery/GalleryCore.vue";
import { CollectionCache } from "@/types/collection";
import GalleryNavigation from "@/components/Gallery/GalleryNavigation.vue";
import { GalleryQuery } from "@/graphql/gallery/gallery.graphql";
import {
  GalleryFilter,
  GalleryInput,
  GalleryOrder,
  GallerySort,
  GalleryType,
  Pager,
  Upload,
  GallerySearchMode,
  SearchModeInput
} from "@/gql/graphql";
import { isNumeric } from "@/plugins/isNumeric";
import {
  useApolloClient,
  useSubscription,
  UseSubscriptionReturn
} from "@vue/apollo-composable";
import functions from "@/plugins/functions";
import { UploadsSubscription } from "@/graphql/gallery/subscriptions/createUploads.graphql";
import { UpdateUploadsSubscription } from "@/graphql/gallery/subscriptions/updateUploads.graphql";

export default defineComponent({
  components: { GalleryNavigation, GalleryCore, GalleryCoreInfinite },
  props: ["path", "type", "name", "random", "supports", "id", "filterTypes"],
  provide() {
    return {
      getGallery: this.getGallery,
      removeItemFromCollection: this.removeItemFromCollection,
      deleteItem: this.deleteItem,
      updateItem: this.updateItem
    };
  },
  data() {
    return {
      gallery: undefined as
        | {
            items: Upload[];
            pager: Pager;
          }
        | undefined,
      page: 1,
      loading: true,
      requestVersion: 0,
      loadFailed: false,
      GalleryType,
      show: {
        search: "",
        metadata: true,
        selected: [GalleryFilter.IncludeMetadata],
        sort: GallerySort.CreatedAt,
        order: GalleryOrder.Desc,
        /**
         * @description If the current state is a search
         */
        searched: false
      },
      randomLoading: false,
      createSubscription: null as UseSubscriptionReturn<any, any> | null,
      updateSubscription: null as UseSubscriptionReturn<any, any> | null,
      types: {
        [GallerySearchMode.User]: "user:",
        [GallerySearchMode.Before]: "before:",
        [GallerySearchMode.After]: "after:",
        [GallerySearchMode.During]: "during:",
        [GallerySearchMode.Order]: "order:",
        [GallerySearchMode.Type]: "type:"
      }
    };
  },
  computed: {
    rid() {
      const id = this.$route.params.id;
      return isNumeric(id) ? parseInt(id) : id;
    }
  },
  methods: {
    async randomAttachment() {
      this.randomLoading = true;
      try {
        const {
          data: { gallery }
        } = await useApolloClient().client.query({
          query: GalleryQuery,
          variables: {
            input: {
              page: 1,
              type: this.type,
              order: GalleryOrder.Random,
              limit: 1,
              collectionId: typeof this.rid === "number" ? this.rid : undefined,
              shareLink: typeof this.rid === "string" ? this.rid : undefined
            }
          },
          fetchPolicy: "network-only"
        });
        const attachment = gallery?.items?.[0]?.attachment;
        if (attachment) {
          functions.copy(this.$app.domain + attachment);
        }
      } finally {
        this.randomLoading = false;
      }
    },
    removeItemFromCollection(item: Upload, collection: CollectionCache) {
      const index = this.gallery.items.findIndex(
        (i: Upload) => i.id === item.id
      );
      if (index === -1) return;
      this.gallery.items[index] = {
        ...this.gallery.items[index],
        collections: this.gallery.items[index]?.collections.filter(
          (c: any) => c.id !== collection.id
        )
      };
    },
    deleteItem(item: Upload) {
      const index = this.gallery.items.findIndex((i: any) => i.id === item.id);
      if (index === -1) return;
      this.gallery.items.splice(index, 1);
    },
    updateItem({
      item,
      collection
    }: {
      item: number;
      collection: CollectionCache;
    }) {
      const index = this.gallery.items.findIndex((i: any) => i.id === item);
      if (index === -1) return;
      this.gallery.items[index] = {
        ...this.gallery.items[index],
        collections: [...(this.gallery.items[index].collections ?? []), collection]
      };
    },
    handleGlobalKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const input = document.getElementById(
        "gallery-search-input"
      ) as HTMLInputElement | null;
      if (input) {
        event.preventDefault();
        input.focus();
      }
    },
    restoreOptionsFromQuery() {
      const q = this.$route.query;
      if (typeof q.q === "string") {
        this.show.search = q.q;
      }
      if (
        typeof q.sort === "string" &&
        Object.values(GallerySort).includes(q.sort as GallerySort)
      ) {
        this.show.sort = q.sort as GallerySort;
      }
      if (
        typeof q.order === "string" &&
        Object.values(GalleryOrder).includes(q.order as GalleryOrder)
      ) {
        this.show.order = q.order as GalleryOrder;
      }
      if (typeof q.filters === "string" && q.filters.length) {
        const parsed = q.filters
          .split(",")
          .filter((f): f is GalleryFilter =>
            Object.values(GalleryFilter).includes(f as GalleryFilter)
          );
        if (parsed.length) {
          this.show.selected = parsed;
        }
      }
    },
    buildSyncedQuery() {
      const query: Record<string, any> = { ...this.$route.query };
      const trimmed = this.show.search.trim();
      if (trimmed) query.q = trimmed;
      else delete query.q;

      if (this.show.sort !== GallerySort.CreatedAt) query.sort = this.show.sort;
      else delete query.sort;

      if (this.show.order !== GalleryOrder.Desc) query.order = this.show.order;
      else delete query.order;

      const defaultFilters = [GalleryFilter.IncludeMetadata];
      const isDefaultFilters =
        this.show.selected.length === defaultFilters.length &&
        this.show.selected.every((f) => defaultFilters.includes(f));
      if (!isDefaultFilters) query.filters = this.show.selected.join(",");
      else delete query.filters;

      return query;
    },
    applyOptions() {
      this.page = 1;
      const query = this.buildSyncedQuery();
      if (Number(this.$route.params.page) > 1) {
        this.$router.replace({
          name: this.$route.name,
          params: { ...this.$route.params, page: "1" },
          query
        });
      } else {
        this.$router.replace({
          name: this.$route.name,
          params: this.$route.params,
          query
        });
        this.getGallery();
      }
    },
    async getGallery() {
      const version = ++this.requestVersion;
      this.loadFailed = false;
      this.loading = true;
      if (this.$experiments.experiments.PROGRESSIVE_UI) {
        this.$app.componentLoading = true;
      }
      const query = this.show.search.trim();
      const advanced: SearchModeInput[] = [];
      let search = query;
      for (const [mode, prefix] of Object.entries<string>(this.types)) {
        if (!query.startsWith(prefix)) continue;
        const [value, ...rest] = query.slice(prefix.length).split(/\s+/);
        if (value) {
          advanced.push({ mode: mode as GallerySearchMode, value });
          search = rest.join(" ");
        }
        break;
      }
      const input: GalleryInput = {
        page: this.page,
        filters: [...this.show.selected],
        search,
        sort: this.show.sort,
        type: this.type,
        order: this.show.order,
        collectionId: typeof this.rid === "number" ? this.rid : undefined,
        shareLink: typeof this.rid === "string" ? this.rid : undefined,
        advanced
      };
      try {
        const {
          data: { gallery }
        } = await this.$apollo.query({
          query: GalleryQuery,
          fetchPolicy: "network-only",
          variables: { input }
        });
        if (version !== this.requestVersion) return;
        this.show.searched =
          !!query ||
          input.filters.some(
            (filter) => filter !== GalleryFilter.IncludeMetadata
          );
        this.gallery = gallery;
        return gallery;
      } catch (error) {
        if (version === this.requestVersion) this.loadFailed = true;
      } finally {
        if (version === this.requestVersion) {
          this.loading = false;
          if (this.$experiments.experiments.PROGRESSIVE_UI)
            this.$app.componentLoading = false;
        }
      }
    },
    socketRegister(
      uploads:
        | { upload: Upload; url: string }
        | { upload: Upload; url: string }[]
    ) {
      if (this.page !== 1) return;
      if (Array.isArray(uploads)) {
        for (const upload of uploads) {
          this.gallery = {
            items: [upload.upload, ...this.gallery.items],
            pager: this.gallery.pager
          };
        }
      } else {
        this.gallery.items.unshift(uploads.upload);
      }
    },
    init() {
      this.$app.title = this.name || "Gallery";
      this.page = parseInt(this.$route.params.page as string) || 1;
      this.restoreOptionsFromQuery();
      this.getGallery();
      this.generateSubscription();
    },
    generateSubscription() {
      this.createSubscription?.stop();
      this.createSubscription = useSubscription(
        UploadsSubscription,
        {
          input: {
            type: this.type,
            collectionId: typeof this.id === "number" ? this.id : undefined
          }
        },
        {
          context: {
            noToast: true
          }
        }
      );

      this.updateSubscription?.stop();
      this.updateSubscription = useSubscription(
        UpdateUploadsSubscription,
        {},
        {
          context: {
            noToast: true
          }
        }
      );
    }
  },
  mounted() {
    this.init();
    window.addEventListener("keydown", this.handleGlobalKeyDown);
  },
  beforeUnmount() {
    window.removeEventListener("keydown", this.handleGlobalKeyDown);
    this.requestVersion++;
    if (this.loading && this.$experiments.experiments.PROGRESSIVE_UI)
      this.$app.componentLoading = false;
    this.createSubscription?.stop();
    this.updateSubscription?.stop();
  },
  watch: {
    "createSubscription.result"(val) {
      const upload = val?.onCreateUpload?.upload;
      if (
        !upload ||
        !this.gallery ||
        this.page !== 1 ||
        this.gallery.items.some((item) => item.id === upload.id)
      )
        return;
      if (
        this.show.searched ||
        this.show.sort !== GallerySort.CreatedAt ||
        this.show.order !== GalleryOrder.Desc
      ) {
        this.getGallery();
        return;
      }
      this.gallery = {
        ...this.gallery,
        items: [upload, ...this.gallery.items],
        pager: {
          ...this.gallery.pager,
          totalItems: this.gallery.pager.totalItems + 1
        }
      };
    },
    "updateSubscription.result"(val) {
      if (!val || !this.gallery) return;
      for (const upload of val.onUpdateUploads) {
        const index = this.gallery.items.findIndex(
          (i: any) => i.id === upload.id
        );
        if (index === -1) continue;
        this.gallery.items[index] = {
          ...this.gallery.items[index],
          ...upload
        };
      }
    },
    "$route.params.page"(page) {
      this.page = parseInt(page) || 1;
      this.getGallery();
    },
    type() {
      this.init();
    },
    endpoint() {
      this.init();
    },
    id() {
      this.init();
    }
  }
});
</script>
