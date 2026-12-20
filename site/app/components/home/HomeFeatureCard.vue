<!-- One 420 × 540 card of a rail: a title on top and an illustration (default slot) under it.
     The tone is one of the four card colours of the design. The rail slides the cards in.
     On hover the card gets selected the way a frame does in Figma: a blue box with corner
     handles and the size badge under it. -->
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

const HANDLES = ['-top-[5px] -left-[5px]', '-top-[5px] -right-[5px]', '-bottom-[5px] -left-[5px]', '-right-[5px] -bottom-[5px]']
</script>

<template>
  <article class="feature-card group relative h-[540px] w-[420px] shrink-0 snap-start" :style="{ '--i': props.index }">
    <div class="relative h-full overflow-hidden rounded-card" :class="TONES[props.tone]">
      <h3 class="relative z-10 max-w-[348px] p-9 text-card">{{ title }}</h3>
      <div class="absolute inset-0" aria-hidden="true"><slot /></div>
    </div>

    <div class="selection pointer-events-none absolute -inset-[3px] border-2 border-ice-500" aria-hidden="true">
      <span v-for="h in HANDLES" :key="h" class="handle absolute size-2.5 border-[1.5px] border-ice-500 bg-white" :class="h" />
      <span class="badge absolute top-full left-1/2 mt-2 -translate-x-1/2 rounded-md bg-ice-500 px-1.5 py-0.5 font-mono text-xs text-white">
        420 × 540
      </span>
    </div>
  </article>
</template>

<style scoped>
.selection,
.handle,
.badge {
  opacity: 0;
}

.feature-card:hover :is(.selection, .handle, .badge) {
  opacity: 1;
}

@media (prefers-reduced-motion: no-preference) {
  .feature-card {
    --spring: cubic-bezier(0.34, 1.3, 0.64, 1);
    --delay: calc(var(--i) * 70ms);
    transition:
      translate 900ms var(--spring) var(--delay),
      scale 900ms var(--spring) var(--delay),
      rotate 900ms var(--spring) var(--delay),
      opacity 300ms ease-out var(--delay);
  }

  /* The box snaps onto the card, then the handles pop and the badge comes up. */
  .selection {
    scale: 1.04;
    transition:
      opacity 150ms ease-out,
      scale 250ms var(--ease-out-soft);
  }

  .handle {
    scale: 0;
    transition:
      opacity 150ms ease-out 120ms,
      scale 250ms cubic-bezier(0.34, 1.56, 0.64, 1) 120ms;
  }

  .badge {
    translate: 0 -6px;
    transition:
      opacity 200ms ease-out 180ms,
      translate 250ms var(--ease-out-soft) 180ms;
  }

  .feature-card:hover .selection,
  .feature-card:hover .handle {
    scale: 1;
  }

  .feature-card:hover .badge {
    translate: 0 0;
  }
}
</style>
