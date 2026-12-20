<!-- Dark hero card. Behind the text loops a 12 s video of a Figma canvas being exported;
     with reduced motion only its first frame (the poster) shows. -->
<script setup lang="ts">
import { Download } from 'lucide-vue-next'
</script>

<template>
  <section class="hero relative z-10 px-10">
    <div
      class="hero-card relative isolate flex h-[min(780px,calc(100svh-148px))] min-h-[560px] items-center justify-center overflow-hidden rounded-card bg-[radial-gradient(circle_at_center,#171f26,#0d0d0f)]"
    >
      <img src="/video/hero-bg-poster.webp" alt="" class="absolute inset-0 -z-10 size-full object-cover" />
      <video
        class="absolute inset-0 -z-10 size-full object-cover motion-reduce:hidden"
        autoplay
        muted
        loop
        playsinline
        preload="auto"
        poster="/video/hero-bg-poster.webp"
        aria-hidden="true"
      >
        <source src="/video/hero-bg.mp4" type="video/mp4" />
      </video>

      <div class="hero-copy flex flex-col items-center gap-7 px-6 text-center">
        <p class="text-lg text-zinc-400">A Figma plugin for designers and developers</p>
        <h1 class="font-display text-hero text-zinc-50">Your Figma page,<br />as a real Nuxt site</h1>
        <UiButton to="/sign-in" variant="hero" size="lg" :icon="Download" class="mt-4">Install for Figma</UiButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* As the hero scrolls away the card settles back and the copy fades: the page takes over. */
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .hero {
      view-timeline-name: --hero;
    }

    .hero-card {
      animation: settle linear both;
      animation-timeline: --hero;
      animation-range: exit 0% exit 100%;
    }

    .hero-copy {
      animation: fade-up linear both;
      animation-timeline: --hero;
      animation-range: exit 0% exit 60%;
    }
  }
}

@keyframes settle {
  to {
    scale: 0.94;
  }
}

@keyframes fade-up {
  to {
    opacity: 0;
    translate: 0 -64px;
  }
}
</style>
