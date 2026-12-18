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
    applyOptions() {
      this.page = 1;
      if (Number(this.$route.params.page) > 1) {
        this.$router.replace({
          name: this.$route.name,
          params: { ...this.$route.params, page: "1" },
          query: this.$route.query
        });
      } else {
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
  },
  beforeUnmount() {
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
