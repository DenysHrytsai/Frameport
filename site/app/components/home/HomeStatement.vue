<!-- A big two-line statement as a scroll scene. The scene starts under the end of the section
     before it (which sits above it), so its text waits in the middle of the screen hidden behind
     that section. As the section scrolls away the text appears where it stands (fades in, grows
     from 95 %) while the page behind takes the scene's colour (see main.css); it holds for about
     half a screen, then scrolls up with what comes next. It never fades out, and the colour
     stays until the next scene. The second line holds a small tilted tile (slot "tile"); actions
     go in the default slot. -->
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
    /* A screen for the pinned stage + 50svh of scroll to play it; it starts 50svh under the section before it. */
    .scene {
      position: relative;
      height: 150svh;
      margin-top: -50svh;
      padding-block: 0;
      view-timeline-name: var(--scene);
    }

    /* "contain" starts when the scene's top reaches the top of the screen, i.e. when the stage
       pins; the text comes in over the first 40 % of the hold. */
    .scene-stage {
      position: sticky;
      top: 0;
      height: 100svh;
      animation: stage-in linear both;
      animation-timeline: var(--scene);
      animation-range: contain 0% contain 40%;
    }

    .dark .scene-ink,
    .dark :slotted(.scene-caption) {
      animation: ink-light linear forwards;
      animation-timeline: var(--scene);
      animation-range: contain 0% contain 40%;
    }

    .statement-tile {
      animation: tile-in linear both;
      animation-timeline: var(--scene);
      animation-range: contain 10% contain 45%;
    }
  }
}

@keyframes stage-in {
  from {
    opacity: 0;
    scale: 0.95;
  }
}

@keyframes ink-light {
  to {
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
