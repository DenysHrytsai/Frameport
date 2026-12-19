<!-- A big two-line statement as a scroll scene: the section is two screens tall, the text
     rises to the middle of the screen and stays there while the page behind it takes the
     scene's colour (see main.css), then the text fades out and the colour goes back.
     The second line holds a small tilted tile (slot "tile"); actions go in the default slot. -->
<script setup lang="ts">
defineProps<{
  first: string
  before: string
  after: string
  /** Name of the scene's view timeline; main.css tints the page along it. */
  scene: '--scene-1' | '--scene-2' | '--scene-3'
  /** The scene's colour is dark: the text turns light with it. */
  dark?: boolean
}>()
</script>

<template>
  <section class="scene" :class="{ dark }" :style="{ '--scene': scene }">
    <div class="scene-stage flex flex-col items-center justify-center gap-7 text-center">
      <h2 class="scene-ink text-statement text-ice-950">
        <span class="block">{{ first }}</span>
        <span class="mt-7 flex items-center justify-center gap-4">
          {{ before }}
          <span class="statement-tile inline-flex" aria-hidden="true"><slot name="tile" /></span>
          {{ after }}
        </span>
      </h2>
      <div class="flex flex-col items-center gap-7">
        <slot />
      </div>
    </div>
  </section>
</template>

<style scoped>
.scene {
  padding-block: 120px;
}

@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .scene {
      height: 200svh;
      padding-block: 0;
      view-timeline-name: var(--scene);
    }

    .scene-stage {
      position: sticky;
      top: 0;
      height: 100svh;
      animation: stage linear both;
      animation-timeline: var(--scene);
      animation-range: entry 50% contain 100%;
    }

    .dark .scene-ink,
    .dark :slotted(.scene-caption) {
      animation: ink-light linear;
      animation-timeline: var(--scene);
      animation-range: entry 50% exit 50%;
    }

    .statement-tile {
      animation: tile-in linear both;
      animation-timeline: var(--scene);
      animation-range: entry 60% entry 100%;
    }
  }
}

/* entry 50 → 100 % is the first third: rise in; contain 60 → 100 % is the last quarter: fade out. */
@keyframes stage {
  0% {
    opacity: 0;
    translate: 0 64px;
  }
  33%,
  73% {
    opacity: 1;
    translate: 0 0;
    scale: 1;
  }
  100% {
    opacity: 0;
    translate: 0 -48px;
    scale: 0.96;
  }
}

@keyframes ink-light {
  25%,
  75% {
    color: var(--color-ice-50);
  }
}

@keyframes tile-in {
  from {
    scale: 0.4;
    rotate: -24deg;
    opacity: 0;
  }
  70% {
    scale: 1.08;
  }
}
</style>
