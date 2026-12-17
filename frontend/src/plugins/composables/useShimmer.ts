import { computed, onBeforeUnmount, ref } from "vue";
import { useExperimentsStore } from "@/store/experiments.store";
import { useDisplay } from "vuetify";

export function useShimmer() {
  const { mobile } = useDisplay();
  const shimmerX = ref(50);
  const shimmerY = ref(50);
  const isHovered = ref(false);

  const experimentsStore = useExperimentsStore();
  const eligibleForShimmer = computed(() => {
    return (
      experimentsStore.experiments.INTERACTIVE_BUTTONS &&
      !experimentsStore.experiments.DISABLE_ANIMATIONS &&
      !mobile.value
    );
  });

  let frame: number | undefined;
  let x = 0;
  let y = 0;

  function handleMouseMove(event: MouseEvent) {
    if (!eligibleForShimmer.value) return;
    x = event.clientX;
    y = event.clientY;
    if (frame !== undefined) return;
    const target = event.currentTarget as HTMLElement;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      shimmerX.value = ((x - rect.left) / rect.width) * 100;
      shimmerY.value = ((y - rect.top) / rect.height) * 100;
    });
  }

  function handleMouseEnter() {
    if (!eligibleForShimmer.value) return;
    isHovered.value = true;
  }

  function handleMouseLeave() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    isHovered.value = false;
  }

  onBeforeUnmount(handleMouseLeave);

  return {
    shimmerX,
    shimmerY,
    isHovered,
    handleMouseMove,
    handleMouseEnter,
    handleMouseLeave,
    eligibleForShimmer
  };
}
