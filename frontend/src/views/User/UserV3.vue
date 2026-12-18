<template>
  <div v-if="user" :class="{ 'tutorial-tip-userv3': tutorial }">
    <UserV3Settings
      v-model="config.dialog"
      :component="selectedComponent"
      :components="components"
      :user="user"
      @trigger="layout = $user.user.profileLayout"
      @update="updateProp"
    />
    <UserBanner
      :height="username ? 250 : undefined"
      :user="user"
      @refresh-user="getUser(false)"
    />
    <v-container class="mt-2" style="max-width: 100%">
      <v-row>
        <v-col cols="12" style="flex: 1 1 auto; width: 200px">
          <v-row class="mb-4 align-end" no-gutters>
            <v-col
              class="d-flex flex-wrap align-center justify-between gap-4 fix-profile-v3"
              cols="12"
            >
              <div class="d-flex align-center gap-4 min-w-0">
                <v-hover v-slot="{ isHovering }">
                  <div
                    class="position-relative flex-shrink-0"
                    :class="{ 'profile-avatar-overlap': !username }"
                  >
                    <UserAvatar
                      :edit="user.id === $user.user?.id"
                      :status="true"
                      :user="user"
                      size="110"
                      @refresh="getUser(false)"
                    >
                      <accessible-transition
                        v-if="$user.user?.id === user.id"
                        :duration="{ enter: 300, leave: 300 }"
                        appear
                        name="fade-transition"
                      >
                        <tpu-btn
                          v-if="isHovering"
                          class="rounded-xl"
                          icon
                          style="position: absolute; top: 10px; right: 10px"
                        >
                          <v-icon>mdi-pencil</v-icon>
                        </tpu-btn>
                      </accessible-transition>
                    </UserAvatar>
                  </div>
                </v-hover>
                <div class="min-w-0">
                  <div class="d-flex align-center flex-wrap gap-2">
                    <h1
                      :class="username ? 'pointer' : ''"
                      class="user-content text-2xl font-semibold tracking-tight m-0"
                      @click="username ? $router.push(`/u/${username}`) : ''"
                    >
                      {{ $friends.getName(user) }}
                    </h1>
                    <v-chip v-if="user?.bot" size="x-small" variant="tonal">
                      BOT
                    </v-chip>
                    <span
                      v-if="$friends.getName(user) !== user.username"
                      class="text-medium-emphasis user-content text-base"
                    >
                      @{{ user.username }}
                    </span>
                  </div>
                  <UserBadges
                    class="mt-1"
                    :primary-color="primaryColorResult.primary"
                    :user="user"
                  />
                </div>
              </div>

              <div class="d-flex align-center flex-wrap gap-2 user-content">
                <tpu-btn
                  v-if="
                    $experiments.experiments.USER_V3_MODIFY &&
                    user?.id === $user.user?.id &&
                    !forceLayout
                  "
                  size="small"
                  variant="tonal"
                  rounded="lg"
                  @click="
                    config.component = undefined;
                    config.dialog = true;
                  "
                >
                  <v-icon start size="18">mdi-cog</v-icon>
                  Settings
                </tpu-btn>
                <tpu-btn
                  v-if="
                    $experiments.experiments.USER_V3_MODIFY &&
                    user?.id === $user.user?.id &&
                    !forceLayout
                  "
                  size="small"
                  :color="config.editMode ? 'blue' : undefined"
                  rounded="lg"
                  variant="tonal"
                  @click="
                    config.editMode = !config.editMode;
                    updateLayout();
                  "
                >
                  <v-icon start size="18">
                    {{ config.editMode ? "mdi-check" : "mdi-pencil" }}
                  </v-icon>
                  {{ config.editMode ? "Done Editing" : "Edit Profile" }}
                </tpu-btn>
                <tpu-btn
                  v-if="user?.friend === FriendStatus.Accepted"
                  size="small"
                  variant="tonal"
                  rounded="lg"
                  @click.stop="
                    $app.dialogs.nickname.userId = user?.id || 0;
                    $app.dialogs.nickname.value = true;
                  "
                >
                  <v-icon start size="18">mdi-rename</v-icon>
                  Set Nickname
                </tpu-btn>
                <tpu-btn
                  v-if="friends && user.id !== $user.user?.id"
                  size="small"
                  variant="tonal"
                  rounded="lg"
                  :color="friends.color"
                  :loading="friendLoading"
                  @click.stop="doFriendRequest"
                >
                  <v-icon start size="18">
                    {{ friends.icon }}
                  </v-icon>
                  {{ friends.text }}
                </tpu-btn>
                <tpu-btn
                  v-if="
                    friends.status === FriendStatus.Accepted &&
                    $experiments.experiments['COMMUNICATIONS']
                  "
                  size="small"
                  color="blue"
                  variant="flat"
                  rounded="lg"
                  @click="chat"
                  :loading="friendLoading"
                >
                  <v-icon start size="18">mdi-message-processing</v-icon>
                  Message
                </tpu-btn>
              </div>
            </v-col>
          </v-row>
          <UserV3AddMenu
            v-if="config.editMode"
            :components="visibleComponents"
            @add="addItemDebug"
          />
          <VueDraggable
            v-if="layout"
            v-model="layout.layout.columns[0].rows"
            :disabled="!config.editMode"
            handle=".drag-handle"
            item-key="id"
          >
            <div
              v-for="component in layout.layout.columns[0].rows"
              :key="component.id"
            >
              <UserV3ComponentHandler
                :component="component"
                :components="visibleComponents"
                :edit-mode="config.editMode"
                :gold="gold"
                :primary="primary"
                :user="user"
                :username="username"
                @add-to-parent="
                  component.props ? component.props.children.push($event) : ''
                "
                @delete="deleteComponent($event || component)"
                @move-down="move($event || component, 1)"
                @move-up="move($event || component, -1)"
                @settings="
                  config.component = $event || component;
                  config.dialog = true;
                "
                @modify-prop="
                  component.props
                    ? (component.props[$event.prop] = $event.value)
                    : ''
                "
              />
            </div>
          </VueDraggable>
        </v-col>
        <v-col
          v-if="!username && layout?.config?.showStatsSidebar !== false"
          cols="12"
          md="3"
          sm="12"
          xl="3"
          xxl="2"
          style="flex: 0 1 auto; white-space: nowrap"
        >
          <StatsCard
            v-if="user.xp"
            title="Money donated"
            class="my-3"
            :gold="gold"
            :primary-color="primaryColorResult.primary"
            :value="user.xp < 0 ? '-$' + user.xp * -1 : '$' + user.xp"
          >
            <div>
              <v-tooltip location="top" activator="parent" class="text-center">
                ${{ user.xp }} / ${{ calculatePercentage(user.xp) }}
                <br />
                Milestone {{ calculateMilestones(user.xp) }}
              </v-tooltip>
              <v-progress-linear
                class="rounded-xl mt-1 mb-1"
                :color="primaryColorResult.primary"
                :height="5"
                :model-value="(user.xp / calculatePercentage(user.xp)) * 100"
              />
            </div>
          </StatsCard>
          <InsightsPromoCard
            v-if="
              user.insights === UserInsights.Everyone ||
              (user.insights === UserInsights.Friends &&
                user.friend === FriendStatus.Accepted)
            "
            :end-color="user.plan.id === 6 ? '#F57F17' : '#4A148C'"
            :gold="gold"
            :start-color="user.plan.id === 6 ? '#FBC02D' : '#6A1B9A'"
            :username="user.username"
          />
          <div class="grid grid-cols-2 gap-3 my-3">
            <v-card
              :color="
                $vuetify.theme.global.name === 'amoled' ? undefined : 'card'
              "
              :variant="
                $vuetify.theme.global.name === 'amoled' ? 'outlined' : 'flat'
              "
              :class="[
                'rounded-xl p-3',
                { 'bg-surface': $vuetify.theme.global.name === 'amoled' }
              ]"
              elevation="0"
            >
              <div class="text-xs text-medium-emphasis">Joined</div>
              <div class="text-base font-semibold">
                {{ $date(user.createdAt).format("DD/MM/YYYY") }}
              </div>
            </v-card>
            <v-card
              :color="
                $vuetify.theme.global.name === 'amoled' ? undefined : 'card'
              "
              :variant="
                $vuetify.theme.global.name === 'amoled' ? 'outlined' : 'flat'
              "
              :class="[
                'rounded-xl p-3',
                { 'bg-surface': $vuetify.theme.global.name === 'amoled' }
              ]"
              elevation="0"
            >
              <div class="text-xs text-medium-emphasis">Uploads</div>
              <div class="text-base font-semibold">
                {{ user.stats.uploads.toLocaleString() }}
              </div>
            </v-card>
            <v-card
              :color="
                $vuetify.theme.global.name === 'amoled' ? undefined : 'card'
              "
              :variant="
                $vuetify.theme.global.name === 'amoled' ? 'outlined' : 'flat'
              "
              :class="[
                'rounded-xl p-3',
                { 'bg-surface': $vuetify.theme.global.name === 'amoled' }
              ]"
              elevation="0"
            >
              <div class="text-xs text-medium-emphasis">Storage Used</div>
              <div class="text-base font-semibold">
                {{ $functions.fileSize(user.quota || 0) }}
              </div>
            </v-card>
            <v-card
              :color="
                $vuetify.theme.global.name === 'amoled' ? undefined : 'card'
              "
              :variant="
                $vuetify.theme.global.name === 'amoled' ? 'outlined' : 'flat'
              "
              :class="[
                'rounded-xl p-3',
                { 'bg-surface': $vuetify.theme.global.name === 'amoled' }
              ]"
              elevation="0"
            >
              <div class="text-xs text-medium-emphasis">Collections</div>
              <div class="text-base font-semibold">
                {{ user.stats.collections.toLocaleString() }}
              </div>
            </v-card>
            <v-card
              :color="
                $vuetify.theme.global.name === 'amoled' ? undefined : 'card'
              "
              :variant="
                $vuetify.theme.global.name === 'amoled' ? 'outlined' : 'flat'
              "
              :class="[
                'rounded-xl p-3',
                { 'bg-surface': $vuetify.theme.global.name === 'amoled' }
              ]"
              elevation="0"
            >
              <div class="text-xs text-medium-emphasis">Collectivizations</div>
              <div class="text-base font-semibold">
                {{ user.stats.collectionItems.toLocaleString() }}
              </div>
            </v-card>
            <v-card
              :color="
                $vuetify.theme.global.name === 'amoled' ? undefined : 'card'
              "
              :variant="
                $vuetify.theme.global.name === 'amoled' ? 'outlined' : 'flat'
              "
              :class="[
                'rounded-xl p-3',
                { 'bg-surface': $vuetify.theme.global.name === 'amoled' }
              ]"
              elevation="0"
            >
              <div class="text-xs text-medium-emphasis">Hours</div>
              <div class="text-base font-semibold">
                {{ user.stats.pulse.toLocaleString() }}
              </div>
            </v-card>
            <v-card
              :color="
                $vuetify.theme.global.name === 'amoled' ? undefined : 'card'
              "
              :variant="
                $vuetify.theme.global.name === 'amoled' ? 'outlined' : 'flat'
              "
              :class="[
                'rounded-xl p-3',
                { 'bg-surface': $vuetify.theme.global.name === 'amoled' }
              ]"
              elevation="0"
            >
              <div class="text-xs text-medium-emphasis">Documents</div>
              <div class="text-base font-semibold">
                {{ user.stats.docs.toLocaleString() }}
              </div>
            </v-card>
            <v-card
              :color="
                $vuetify.theme.global.name === 'amoled' ? undefined : 'card'
              "
              :variant="
                $vuetify.theme.global.name === 'amoled' ? 'outlined' : 'flat'
              "
              :class="[
                'rounded-xl p-3',
                { 'bg-surface': $vuetify.theme.global.name === 'amoled' }
              ]"
              elevation="0"
            >
              <div class="text-xs text-medium-emphasis">Messages</div>
              <div class="text-base font-semibold">
                {{ user.stats.messages.toLocaleString() }}
              </div>
            </v-card>
          </div>
        </v-col>
      </v-row>
    </v-container>
  </div>
</template>

<script lang="ts">
import { defineComponent, h, markRaw } from "vue";
import UserBanner from "@/components/Users/UserBanner.vue";
import UserAvatar from "@/components/Users/UserAvatar.vue";
import UserBadges from "@/components/Users/UserBadges.vue";
import StatsCard from "@/components/Dashboard/StatsCard.vue";
import InsightsPromoCard from "@/views/Insights/PromoCard.vue";
import { DefaultThemes } from "@/plugins/vuetify";
import UserV3Settings from "@/components/Users/UserV3/Dialogs/Settings.vue";
import UserV3ComponentHandler from "@/components/Users/UserV3/Widgets/UserV3ComponentHandler.vue";
import { VueDraggable } from "vue-draggable-plus";
import { Component, Rows } from "@/types/userv3";
import UserV3AddMenu from "@/components/Users/UserV3/AddMenu.vue";
import { FriendStatus, ProfileLayout, User, UserInsights } from "@/gql/graphql";
import { RiSettings5Line } from "@remixicon/vue";
import { RailMode } from "@/store/progressive.store";
import AccessibleTransition from "@/components/Core/AccessibleTransition.vue";

export default defineComponent({
  components: {
    AccessibleTransition,
    UserV3AddMenu,
    UserV3ComponentHandler,
    UserV3Settings,
    InsightsPromoCard,
    StatsCard,
    UserBadges,
    UserAvatar,
    UserBanner,
    VueDraggable
  },
  props: ["username", "forceLayout", "tutorial"],
  data() {
    return {
      config: {
        dialog: false,
        editMode: false,
        component: undefined as string | undefined
      },
      defaultLayout: {
        layout: {
          columns: [
            {
              rows: [
                {
                  name: "profile-info",
                  id: this.$functions.uuid()
                },
                {
                  name: "divider",
                  id: this.$functions.uuid(),
                  props: {
                    mutualCollections: true
                  }
                },
                {
                  name: "mutual-collections",
                  id: this.$functions.uuid(),
                  props: {
                    mutualCollections: true
                  }
                },
                {
                  name: "divider",
                  id: this.$functions.uuid(),
                  props: {
                    mutualFriends: true
                  }
                },
                {
                  name: "mutual-friends",
                  id: this.$functions.uuid(),
                  props: {
                    mutualFriends: true
                  }
                },
                {
                  name: "divider",
                  id: this.$functions.uuid(),
                  props: {
                    friendsOnly: true
                  }
                },
                {
                  name: "core-statistics",
                  id: this.$functions.uuid(),
                  props: {
                    friendsOnly: true
                  }
                }
              ]
            }
          ]
        },
        config: {
          containerMargin: undefined,
          showStatsSidebar: true
        },
        version: 1
      } as any,
      layout: null as ProfileLayout | undefined | null,
      user: undefined as User | undefined,
      friendLoading: false
    };
  },
  computed: {
    FriendStatus() {
      return FriendStatus;
    },
    UserInsights() {
      return UserInsights;
    },
    components() {
      return [
        {
          id: "spacer",
          name: "Spacer",
          props: {
            height: 1
          },
          meta: {
            height: {
              name: "Height"
            }
          }
        },
        {
          id: "parent",
          name: "Parent",
          props: {
            children: [] as Component[]
          }
        },
        {
          id: "profile-info",
          name: "Profile Info"
        },
        {
          id: "divider",
          name: "Divider"
        },
        {
          id: "social-links",
          name: "Social Links",
          props: {
            friendsOnly: false,
            links: []
          },
          meta: {
            friendsOnly: {
              name: "Friends only",
              description: "Only show when the user is friends with you."
            },
            links: {
              name: "Links",
              description: "A list of social links to display."
            }
          }
        },
        {
          id: "mutual-collections",
          name: "Mutual Collections",
          props: {
            mutualCollections: true
          }
        },
        {
          id: "mutual-friends",
          name: "Mutual Friends"
        },
        {
          id: "core-statistics",
          name: "Core Statistics",
          props: {
            friendsOnly: true
          },
          meta: {
            friendsOnly: {
              name: "Friends only",
              description: "Only show when the user is friends with you."
            }
          }
        },
        {
          id: "last-fm",
          name: "Last.fm",
          disabled: !this.$user.user?.integrations.find(
            (x) => x.type === "lastfm"
          ),
          props: {
            friendsOnly: false,
            display: 7,
            type: "recent"
          },
          meta: {
            friendsOnly: {
              name: "Friends only",
              description: "Only show when the user is friends with you."
            },
            display: {
              name: "Display count",
              description: "How many items to display.",
              type: "range",
              min: 1,
              max: 12,
              step: 1
            },
            type: {
              name: "Type",
              type: "select",
              options: [
                { text: "Recent", value: "recent" },
                { text: "Top", value: "top" }
              ]
            }
          }
        },
        {
          id: "mal",
          name: "MyAnimeList",
          disabled: !this.$user.user?.integrations.find(
            (x) => x.type === "mal"
          ),
          props: {
            friendsOnly: false,
            type: "anime",
            display: 3
          },
          meta: {
            friendsOnly: {
              name: "Friends only",
              description: "Only show when the user is friends with you."
            },
            type: {
              name: "Type",
              type: "select",
              options: [
                { text: "Anime", value: "anime" },
                { text: "Manga", value: "manga" },
                { text: "Profile stats", value: "profile" }
              ]
            },
            display: {
              name: "Display count",
              description: "How many items to display if type is anime/manga.",
              type: "range",
              min: 1,
              max: 10,
              step: 1
            }
          }
        },
        {
          id: "spotify",
          name: "Spotify",
          visible: false,
          props: {
            friendsOnly: false
          }
        },
        {
          id: "steam",
          name: "Steam",
          visible: false,
          props: {
            friendsOnly: false
          }
        },
        {
          id: "github",
          name: "GitHub",
          visible: false,
          props: {
            friendsOnly: false
          }
        },
        {
          id: "jitsi",
          name: "Jitsi Stats",
          visible: false,
          props: {
            friendsOnly: false
          }
        },
        {
          id: "geoguess",
          name: "GeoGuess",
          visible: false,
          props: {
            friendsOnly: false
          }
        }
      ] as Component[];
    },
    visibleComponents() {
      return this.components.filter((x) => x.visible !== false);
    },
    selectedComponent() {
      if (!this.layout) return null;
      let component = this.layout.layout.columns[0].rows.find(
        (x) => x.id === this.config.component
      );
      if (!component) {
        component = this.layout.layout.columns[0].rows
          .find(
            (x) =>
              x?.props?.children &&
              x?.props?.children?.find(
                (y: Component) => y.id === this.config.component
              )
          )
          ?.props?.children?.find(
            (y: Component) => y.id === this.config.component
          );
      }
      if (!component) return null;
      return component;
    },
    primaryColorResult() {
      return this.$user.primaryColorResult(
        this.$user.theme.colors.primary,
        this.gold
      );
    },
    primary() {
      return this.user?.themeEngine?.theme[
        this.$vuetify.theme.name as "dark" | "light" | "amoled"
      ].colors.primary;
    },
    gold() {
      return this.user?.plan.internalName === "GOLD";
    },
    friends() {
      const find = this.$friends.friends.find(
        (friend) => friend.friendId === this.user?.id
      );
      if (!find) {
        return {
          text: "Add Friend",
          color: "green",
          icon: "mdi-account-plus",
          status: FriendStatus.None
        };
      }
      switch (find.status) {
        case FriendStatus.Accepted:
          return {
            text: "Remove Friend",
            color: "red",
            icon: "mdi-account-minus",
            status: FriendStatus.Accepted
          };
        case FriendStatus.Outgoing:
          return {
            text: "Cancel Request",
            color: "grey",
            icon: "mdi-account-minus",
            status: FriendStatus.Outgoing
          };
        case FriendStatus.Incoming:
          return {
            text: "Accept Request",
            color: "green",
            icon: "mdi-account-plus",
            status: FriendStatus.Incoming
          };
        default:
          return {
            text: "Add Friend",
            color: "green",
            icon: "mdi-account-plus",
            status: FriendStatus.None
          };
      }
    }
  },
  watch: {
    "$route.params.username"(val) {
      if (!val) return;
      this.config.editMode = false;
      this.getUser();
    }
  },
  mounted() {
    if (!this.username) this.$app.title = "User";
    this.getUser();
  },
  unmounted() {
    this.setTheme(true);
  },
  methods: {
    updateLayout() {
      if (this.forceLayout) return;
      this.$user.user.profileLayout = this.layout;
      this.$user.save();
    },
    calculatePercentage(value) {
      const rounded = Math.ceil(value / 50) * 50;
      return (rounded / 100) * 100;
    },
    calculateMilestones(value) {
      // calculate how many 50s it has gone up by
      const rounded = Math.ceil(value / 50) * 50;
      return rounded / 50;
    },
    findComponent(
      id: string
    ): { component: Component | null; parent: Rows | Component | null } | null {
      if (!this.layout) return null;

      let component: Component | undefined;
      let parent: Rows | Component | null | undefined;

      const foundRow = this.layout.layout.columns[0].rows.find(
        (x) => x.id === id
      );
      if (foundRow) {
        component = foundRow;
        parent = this.layout.layout.columns[0];
      } else {
        const foundChildRow = this.layout.layout.columns[0].rows.find((x) =>
          x?.props?.children?.find((y: Component) => y.id === id)
        );
        if (foundChildRow && "children" in foundChildRow.props) {
          component = foundChildRow.props.children?.find(
            (y: Component) => y.id === id
          );
          parent = foundChildRow;
        }
      }

      if (component && parent) {
        return { component, parent };
      }

      return null;
    },
    updateProp(data: { key: string; value: any }) {
      if (!this.selectedComponent?.props) return;
      this.selectedComponent.props[data.key] = data.value;
    },
    deleteComponent(component: Component) {
      const comp = this.findComponent(component.id);
      if (!comp?.component) return;
      if ("rows" in comp.parent) {
        comp.parent.rows.splice(comp.parent.rows.indexOf(comp.component), 1);
      } else if ("props" in comp.parent && "children" in comp.parent.props) {
        comp.parent.props.children.splice(
          comp.parent.props.children.indexOf(comp.component),
          1
        );
      }
    },
    move(component: Component, count: number) {
      const comp = this.findComponent(component.id);
      if (!comp?.component || !comp.parent) return;
      if ("rows" in comp.parent) {
        const index = comp.parent.rows.indexOf(comp.component);
        comp.parent.rows.splice(index, 1);
        comp.parent.rows.splice(index + count, 0, comp.component);
      } else if ("props" in comp.parent && "children" in comp.parent.props) {
        const index = comp.parent.props.children.indexOf(comp.component);
        comp.parent.props.children.splice(index, 1);
        comp.parent.props.children.splice(index + count, 0, comp.component);
      }
    },
    addItemDebug(name: string) {
      this.layout?.layout.columns[0].rows.unshift({
        name,
        id: this.$functions.uuid(),
        props: this.components.find((c) => c.id === name)?.props || {}
      });
    },
    setTheme(reset: boolean = false) {
      if (this.$user.disableProfileColors) return false;
      if (this.username) return false;
      if (this.user?.themeEngine?.version !== 1 && !reset) {
        this.setTheme(true);
        return false;
      }
      const theme = reset
        ? this.$user.user?.themeEngine?.theme || new DefaultThemes(false).themes
        : this.user?.themeEngine?.theme;
      if (!theme) return false;
      this.$vuetify.theme.themes.dark = {
        ...this.$vuetify.theme.themes.dark,
        ...theme.dark
      };
      this.$vuetify.theme.themes.light = {
        ...this.$vuetify.theme.themes.light,
        ...theme.light
      };
      this.$vuetify.theme.themes.amoled = {
        ...this.$vuetify.theme.themes.amoled,
        ...theme.amoled
      };
      if (!reset) {
        document.body.style.setProperty(
          "--gradient-offset",
          `${
            this.user?.themeEngine?.gradientOffset ||
            this.$user.user.themeEngine.gradientOffset
          }%`
        );
        this.$app.fluidGradient =
          this.user?.themeEngine?.fluidGradient || this.$app.fluidGradient;
      } else {
        document.body.style.setProperty(
          "--gradient-offset",
          `${this.$user.user?.themeEngine?.gradientOffset || 100}%`
        );
        this.$app.fluidGradient =
          this.$user.user?.themeEngine?.fluidGradient || false;
      }
      return true;
    },
    async chat() {
      this.friendLoading = true;
      const data = await this.$chat.createChat([this.user?.id as number]);
      if (this.username) this.$chat.dialogs.user.value = false;
      this.$router.push(`/communications/${data.association.id}`);
    },
    async doFriendRequest() {
      try {
        if (!this.$user?.user) await this.$router.push("/login");
        this.friendLoading = true;
        await this.axios.post(`/user/friends/${this.user?.id}`);
        this.friendLoading = false;
        this.getUser(false);
      } catch {
        this.friendLoading = false;
      }
    },
    async getUser(load = true) {
      try {
        if (load && !this.username) {
          this.$app.componentLoading = true;
        }
        const username = this.username || this.$route.params.username;
        this.user = await this.$user.getUser(username);
        this.layout =
          this.forceLayout || this.user?.profileLayout || this.defaultLayout;
        if (!this.username)
          this.$app.title = this.user?.username + "'s Profile";
        this.setTheme();

        if (!this.username) {
          this.$ui.currentNavItem = {
            item: this.$ui.userRail(this.user),
            rail: [
              this.$ui.navigation.options[
                this.$experiments.experiments.USERS_IN_DASH
                  ? RailMode.HOME
                  : RailMode.SOCIAL
              ].find((item) => item.path === "/users")
            ]
          };
        }
      } finally {
        this.$app.componentLoading = false;
      }
    }
  }
});
</script>

<style scoped>
@media (min-width: 1600px) {
  .v-container {
    max-width: 80%;
  }
}

.center {
  position: absolute;
  top: 50%;
}

.align-center {
  align-items: center;
}

.justify-end {
  justify-content: space-between;
}

.tpu-float-right {
  margin-left: auto;
}

.cont {
  flex-direction: row;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: center;
}

.profile-avatar-overlap {
  margin-top: -48px;
  border: 4px solid rgb(var(--v-theme-background));
  border-radius: 9999px;
  background: rgb(var(--v-theme-background));
  z-index: 2;
}
</style>

<style>
.text-gradient-custom {
  background: -webkit-linear-gradient(
    v-bind("primaryColorResult.gradient1"),
    v-bind("primaryColorResult.gradient2")
  );
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.tutorial-tip-userv3 .user-content .v-btn,
.tutorial-tip-userv3 .v-avatar,
.tutorial-tip-userv3 #user-header {
  animation: tutorial-tip-glow 3s infinite;
}
</style>
