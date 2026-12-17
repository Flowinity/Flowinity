<template>
  <svg
    ref="logo"
    viewBox="0 0 472 472"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    class="glow-on-hover"
  >
    <path
      d="M202.542 235.958L235.549 202.95L268.609 236.01L235.601 269.018L202.542 235.958Z"
      :fill="fillColor"
      :stroke="fillColor"
      stroke-width="20"
    />
    <g ref="outer" style="transform-origin: 50% 50%">
      <path
        d="M380.043 236.015L380.043 236.008V236.001C380.038 228.808 377.185 221.894 372.085 216.794L202.49 47.1989L235.547 14.1421L416.383 194.978C439.044 217.639 439.044 254.381 416.383 277.041L329.951 363.473L296.892 330.414L372.085 255.22C377.176 250.129 380.037 243.218 380.043 236.015Z"
        :fill="fillColor"
        :stroke="fillColor"
        stroke-width="20"
      />
      <path
        d="M91.5139 235.78L91.5139 235.788V235.795C91.5185 242.987 94.3719 249.902 99.4717 255.002L269.067 424.597L236.01 457.653L55.1735 276.817C32.5124 254.156 32.5131 217.415 55.1737 194.754L141.605 108.322L174.665 141.382L99.4718 216.575C94.3806 221.666 91.5197 228.577 91.5139 235.78Z"
        :fill="fillColor"
        :stroke="fillColor"
        stroke-width="20"
      />
    </g>
    <PridePattern :id="`${id}_pride_gradient`" />
  </svg>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useTheme } from "vuetify";
import anime from "animejs";
import { useExperimentsStore } from "@/store/experiments.store";
import PridePattern from "@/components/Brand/PridePattern.vue";
import { PrideVariant } from "@/types/pride";

const theme = useTheme();

const props = defineProps({
  color: String,
  animate: {
    type: Boolean,
    default: true
  },
  skipInit: {
    type: Boolean,
    default: false
  }
});

// random id
const id = `flowinity-logo-animated-${Math.random().toString(36).substring(7)}`;

const experimentsStore = useExperimentsStore();
const logo = ref<SVGSVGElement>();
const outer = ref<SVGGElement>();
const fillColor = computed(() =>
  experimentsStore.experiments.PRIDE
    ? `url(#${id}_pride_gradient)`
    : theme.current.value.dark
    ? "white"
    : "black"
);

let intro: anime.AnimeTimelineInstance | undefined;
let loading: anime.AnimeTimelineInstance | undefined;
let pending = false;

function animateOnce() {
  if (experimentsStore.experiments.DISABLE_ANIMATIONS) return;
  if (!loading || (intro && !intro.completed)) {
    pending = true;
    return;
  }
  // Pausing at a loop boundary leaves Anime.js at the final frame.
  if (loading.paused) loading.restart();
}

defineExpose({ animateOnce });

onMounted(() => {
  const svg = logo.value!;
  const group = outer.value!;
  const paths = Array.from(svg.querySelectorAll("path"));
  const modern = experimentsStore.experiments.NEW_BRANDING;

  // Build both timelines before playing either. Each logo owns its SVG nodes.
  loading = anime.timeline({
    autoplay: false,
    loop: true,
    easing: "easeInOutQuad",
    duration: 250,
    loopComplete(animation) {
      if (!props.animate) animation.pause();
    }
  });
  if (modern) {
    loading
      .add({
        targets: group,
        rotate: [0, 180],
        duration: 1500,
        easing: "easeInOutElastic"
      })
      .add({
        targets: group,
        rotate: [180, 360],
        delay: 200,
        duration: 1500,
        easing: "easeInOutElastic"
      });
  } else {
    for (const path of paths)
      loading.add({ targets: path, translateY: [0, 1000] });
    for (const path of paths)
      loading.add({ targets: path, translateY: [1000, 0] });
  }

  function finishIntro() {
    svg.classList.remove("force-glow");
    if (pending || props.animate) animateOnce();
    pending = false;
  }
  if (props.skipInit || experimentsStore.experiments.DISABLE_ANIMATIONS) {
    finishIntro();
    return;
  }

  intro = anime.timeline({
    autoplay: false,
    easing: "easeInOutQuad",
    duration: 250,
    complete: finishIntro
  });
  if (modern) {
    for (const path of group.querySelectorAll("path")) {
      intro.add({
        targets: path,
        strokeDashoffset: [anime.setDashoffset, 0],
        duration: 1000,
        easing: "easeInOutSine"
      });
    }
    intro
      .add({ targets: group, fillOpacity: [0, 1], duration: 500 })
      .add({ duration: 1000, begin: () => svg.classList.add("force-glow") });
  } else {
    for (const path of paths)
      intro.add({ targets: path, translateY: [1000, 0] });
  }
  intro.play();
});

watch(
  () => props.animate,
  (active) => {
    if (active) animateOnce();
  }
);

onBeforeUnmount(() => {
  intro?.pause();
  loading?.pause();
});

// only new branding has glowing effect
const glowFilter = computed(() => {
  const pride = experimentsStore.experiments.PRIDE as PrideVariant;
  const gradient = PrideVariant.gradient(pride);
  return `drop-shadow(0 0 12px ${gradient?.[0]?.stopColor || fillColor.value})`;
});
</script>

<style scoped>
.glow-on-hover {
  transition: filter 0.3s ease;
}

.glow-on-hover:hover,
.force-glow {
  filter: v-bind(glowFilter);
}
</style>
