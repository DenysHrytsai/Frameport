<!-- The first screen of this very page, one element per layer. A scene sets --apart (0…1) to lift
     the layers off the page; each then shows the tag it becomes in the code. -->
<script setup lang="ts">
import { Download } from 'lucide-vue-next'
</script>

<template>
  <div class="page">
    <div class="layer ground" style="--lift: 0"><span class="tag">&lt;HomeHero&gt;</span></div>
    <!-- The real, fixed header stands in for it until the page turns. -->
    <div class="layer nav" style="--lift: 2.7" inert><NavPicture /><span class="tag">&lt;SiteHeader&gt;</span></div>
    <h1>
      <span class="sr-only">Drawn in Figma, built in Nuxt</span>
      <span aria-hidden="true" class="layer hero-line hero-first" style="--lift: 1.9">Drawn <br />in<span class="tag">&lt;h1 class="text-hero"&gt;</span></span>
      <span aria-hidden="true" class="layer hero-line hero-second" style="--lift: 1.2">Figma<span class="tag">&lt;span class="ml-auto"&gt;</span></span>
    </h1>
    <div class="layer hero-lead" style="--lift: 0.95">
      Frameport is a Figma plugin. It turns your frames and prototype into a Nuxt project you can open, read and keep.
      <span class="tag">&lt;p class="text-lead"&gt;</span>
    </div>
    <div class="layer hero-button" style="--lift: 0.5">
      <NuxtLink
        to="/sign-in"
        class="flex h-14 items-center gap-2.5 rounded-full bg-zinc-950 px-7 text-lg font-medium whitespace-nowrap text-white transition-colors hover:bg-ice-950"
      >
        <Download class="size-5" aria-hidden="true" />Install for Figma
      </NuxtLink>
      <span class="tag">&lt;NuxtLink to="/sign-in"&gt;</span>
    </div>
  </div>
</template>

<style scoped>
.page {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  color: var(--color-zinc-950);
}

h1 {
  transform-style: preserve-3d;
}

.layer {
  position: absolute;
  transform: translateZ(calc(var(--lift) * var(--apart, 0) * 9vmax));
}

.ground {
  inset: 0;
  background: var(--color-ice-300);
}

.nav {
  top: 20px;
  left: 50%;
  translate: -50% 0;
  opacity: calc(var(--iso, 0) * 12);
  border-radius: 99px;
  box-shadow: 0 0 0 calc(var(--apart, 0) * 3px) var(--color-ice-300);
}

/* Lifted, the text gets a light plate, or it would be ink on the dark page. */
.hero-line::before,
.hero-lead::before {
  content: "";
  position: absolute;
  z-index: -1;
  inset: -0.02em -0.05em;
  background: var(--color-ice-100);
  opacity: calc(var(--apart, 0) * 0.94);
}

.hero-lead::before {
  inset: -0.7em -0.9em;
}

.tag {
  position: absolute;
  bottom: 100%;
  left: 0;
  padding: 0.35em 0.7em;
  background: var(--color-zinc-950);
  box-shadow: inset 0 0 0 2px var(--color-ice-300);
  color: var(--color-ice-300);
  font: 500 max(15px, 1.7vw) / 1.3 var(--font-mono);
  letter-spacing: 0;
  white-space: nowrap;
  opacity: var(--apart, 0);
  pointer-events: none;
}

@media (max-aspect-ratio: 4 / 5) {
  .tag {
    font-size: min(4.6vw, 24px);
  }
}

.hero-lead .tag {
  bottom: calc(100% + 0.4em);
  left: -0.55em;
}

.hero-button .tag {
  bottom: calc(100% + 0.3em);
}
</style>
