import { markRaw, type Component } from "vue";
import {
  RiApps2Line,
  RiBarChart2Line,
  RiBookletLine,
  RiChat1Line,
  RiCollageLine,
  RiHardDrive2Line,
  RiImage2Line,
  RiLineChartLine,
  RiNewspaperLine,
  RiPulseLine
} from "@remixicon/vue";

import WidgetQuickAccess from "./Widgets/WidgetQuickAccess.vue";
import WidgetStorage from "./Widgets/WidgetStorage.vue";
import WidgetRecents from "./Widgets/WidgetRecents.vue";
import WidgetNewsOrAnnouncements from "./Widgets/WidgetNewsOrAnnouncements.vue";
import WidgetCollections from "./Widgets/WidgetCollections.vue";
import WidgetWorkspaces from "./Widgets/WidgetWorkspaces.vue";
import WidgetActivity from "./Widgets/WidgetActivity.vue";
import WidgetCommunications from "./Widgets/WidgetCommunications.vue";
import WidgetGraph from "./Widgets/WidgetGraph.vue";
import WidgetStats from "./Widgets/WidgetStats.vue";

export type ProgressiveWidgetId =
  | "quick"
  | "storage"
  | "recents"
  | "news"
  | "collections"
  | "activity"
  | "communications"
  | "workspaces"
  | "graph"
  | "stats";

export interface ProgressiveWidgetDefinition {
  id: ProgressiveWidgetId;
  nameKey: string;
  descriptionKey: string;
  icon: Component;
  component: Component;
  defaultSpan: 1 | 2;
  allowResize?: boolean;
  showHeader?: boolean;
  frameless?: boolean;
  headerLink?: string;
  headerLinkLabelKey?: string;
}

export interface ProgressiveLayoutItem {
  id: ProgressiveWidgetId;
  span: 1 | 2;
}

export const PROGRESSIVE_LAYOUT_STORAGE_KEY = "progressiveHomeLayout_v1";

export const WIDGET_REGISTRY: Record<
  ProgressiveWidgetId,
  ProgressiveWidgetDefinition
> = {
  quick: {
    id: "quick",
    nameKey: "dashboard.progressive.widgets.quick.name",
    descriptionKey: "dashboard.progressive.widgets.quick.description",
    icon: markRaw(RiApps2Line),
    component: markRaw(WidgetQuickAccess),
    defaultSpan: 1,
    allowResize: true,
    showHeader: true
  },
  storage: {
    id: "storage",
    nameKey: "dashboard.progressive.widgets.storage.name",
    descriptionKey: "dashboard.progressive.widgets.storage.description",
    icon: markRaw(RiHardDrive2Line),
    component: markRaw(WidgetStorage),
    defaultSpan: 1,
    allowResize: false,
    showHeader: true
  },
  recents: {
    id: "recents",
    nameKey: "dashboard.progressive.widgets.recents.name",
    descriptionKey: "dashboard.progressive.widgets.recents.description",
    icon: markRaw(RiImage2Line),
    component: markRaw(WidgetRecents),
    defaultSpan: 2,
    allowResize: true,
    showHeader: true,
    headerLink: "/files",
    headerLinkLabelKey: "dashboard.progressive.allFiles"
  },
  news: {
    id: "news",
    nameKey: "dashboard.progressive.widgets.news.name",
    descriptionKey: "dashboard.progressive.widgets.news.description",
    icon: markRaw(RiNewspaperLine),
    component: markRaw(WidgetNewsOrAnnouncements),
    defaultSpan: 2,
    allowResize: true,
    showHeader: true,
    frameless: false,
    headerLink: "/news",
    headerLinkLabelKey: "dashboard.progressive.viewAll"
  },
  collections: {
    id: "collections",
    nameKey: "dashboard.progressive.widgets.collections.name",
    descriptionKey: "dashboard.progressive.widgets.collections.description",
    icon: markRaw(RiCollageLine),
    component: markRaw(WidgetCollections),
    defaultSpan: 1,
    allowResize: true,
    showHeader: true,
    headerLink: "/collections",
    headerLinkLabelKey: "dashboard.progressive.allCollections"
  },
  activity: {
    id: "activity",
    nameKey: "dashboard.progressive.widgets.activity.name",
    descriptionKey: "dashboard.progressive.widgets.activity.description",
    icon: markRaw(RiPulseLine),
    component: markRaw(WidgetActivity),
    defaultSpan: 1,
    allowResize: false,
    showHeader: true
  },
  communications: {
    id: "communications",
    nameKey: "dashboard.progressive.widgets.communications.name",
    descriptionKey: "dashboard.progressive.widgets.communications.description",
    icon: markRaw(RiChat1Line),
    component: markRaw(WidgetCommunications),
    defaultSpan: 1,
    allowResize: true,
    showHeader: true,
    headerLink: "/communications",
    headerLinkLabelKey: "dashboard.progressive.open"
  },
  workspaces: {
    id: "workspaces",
    nameKey: "dashboard.progressive.widgets.workspaces.name",
    descriptionKey: "dashboard.progressive.widgets.workspaces.description",
    icon: markRaw(RiBookletLine),
    component: markRaw(WidgetWorkspaces),
    defaultSpan: 1,
    allowResize: true,
    showHeader: true,
    headerLink: "/workspaces",
    headerLinkLabelKey: "dashboard.progressive.open"
  },
  graph: {
    id: "graph",
    nameKey: "dashboard.progressive.widgets.graph.name",
    descriptionKey: "dashboard.progressive.widgets.graph.description",
    icon: markRaw(RiLineChartLine),
    component: markRaw(WidgetGraph),
    defaultSpan: 2,
    allowResize: true,
    showHeader: true,
    frameless: false
  },
  stats: {
    id: "stats",
    nameKey: "dashboard.progressive.widgets.stats.name",
    descriptionKey: "dashboard.progressive.widgets.stats.description",
    icon: markRaw(RiBarChart2Line),
    component: markRaw(WidgetStats),
    defaultSpan: 2,
    allowResize: true,
    showHeader: true
  }
};

export const DEFAULT_PROGRESSIVE_LAYOUT: ProgressiveLayoutItem[] = [
  { id: "recents", span: 2 },
  { id: "communications", span: 1 },
  { id: "storage", span: 1 },
  { id: "activity", span: 1 },
  { id: "workspaces", span: 1 },
  { id: "news", span: 2 },
  { id: "collections", span: 1 }
];

export function loadProgressiveLayout(): ProgressiveLayoutItem[] {
  try {
    const raw = localStorage.getItem(PROGRESSIVE_LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESSIVE_LAYOUT.map((item) => ({ ...item }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return DEFAULT_PROGRESSIVE_LAYOUT.map((item) => ({ ...item }));
    }
    const seen = new Set<ProgressiveWidgetId>();
    const layout: ProgressiveLayoutItem[] = [];
    // Keep the Social Hub position when both legacy widgets were present.
    const hasActivity = parsed.some((item) => item?.id === "activity");
    for (const item of parsed) {
      if (typeof item?.id !== "string") continue;
      const id = item.id === "weather" && !hasActivity ? "activity" : item.id;
      if (!Object.hasOwn(WIDGET_REGISTRY, id) || seen.has(id)) continue;
      seen.add(id);
      layout.push({
        id,
        span: item.span === 2 && WIDGET_REGISTRY[id].allowResize ? 2 : 1
      });
    }
    return layout;
  } catch {
    return DEFAULT_PROGRESSIVE_LAYOUT.map((item) => ({ ...item }));
  }
}

export function saveProgressiveLayout(layout: ProgressiveLayoutItem[]): void {
  try {
    localStorage.setItem(
      PROGRESSIVE_LAYOUT_STORAGE_KEY,
      JSON.stringify(layout)
    );
  } catch {
    // ignore storage quota errors
  }
}
