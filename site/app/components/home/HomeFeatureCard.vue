<!-- One 420 × 540 card of a rail: a title on top and an illustration (default slot) under it.
     The tone is one of the four card colours of the design. -->
<script setup lang="ts">
const props = withDefaults(defineProps<{ title: string; tone?: 'sky' | 'white' | 'grey' | 'navy'; index?: number }>(), {
  tone: 'white',
  index: 0,
})

const TONES = {
  sky: 'bg-ice-300 text-ice-800',
  white: 'bg-surface text-ink',
  grey: 'bg-line text-ink',
  navy: 'bg-ice-800 text-ice-50',
}
</script>

<template>
  <article
    class="feature-card group relative h-[540px] w-[420px] shrink-0 snap-start overflow-hidden rounded-card transition-[translate,box-shadow] duration-300 ease-out-soft hover:-translate-y-1.5 hover:shadow-page"
    :class="TONES[props.tone]"
    :style="{ '--i': props.index }"
  >
    <h3 class="relative z-10 max-w-[348px] p-9 text-card">{{ title }}</h3>
    <div class="absolute inset-0" aria-hidden="true"><slot /></div>
  </article>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .feature-card {
      animation: card-in linear both;
      /* The rail's own view timeline: the rail scrolls up the page, the cards slide in one by one. */
      animation-timeline: --rail;
      animation-range: entry calc(10% + var(--i) * 8%) entry calc(80% + var(--i) * 8%);
    }
  }
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateX(120px);
  }
}
</style>
