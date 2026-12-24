<!-- What the last screen shows in both of its layers: the logo, the button and the footer, dark on
     the blue one and blue on the dark one under the liquid. -->
<script setup lang="ts">
import { Download } from 'lucide-vue-next'

defineProps<{ dark?: boolean }>()
</script>

<template>
  <div class="absolute inset-0" :class="dark ? 'text-white' : 'text-zinc-950'">
    <LogoMark class="mark" :class="{ 'text-ice-300': dark }" />
    <div class="end">
      <NuxtLink
        to="/sign-in"
        class="button absolute right-[max(28px,2.8vw)] bottom-[16svh] inline-flex h-20 items-center gap-3 rounded-full px-10 text-2xl font-medium"
        :class="dark ? 'bg-ice-300 text-zinc-950' : 'bg-zinc-950 text-white'"
      >
        <Download class="size-6" aria-hidden="true" />Install for Figma
      </NuxtLink>
      <SiteFooter class="absolute right-[max(28px,2.8vw)] bottom-[4svh] left-[max(28px,2.8vw)]" />
    </div>
  </div>
</template>

<style scoped>
.mark {
  position: absolute;
  top: 9svh;
  right: 2.6vw;
  width: min(30vw, 50svh);
  animation: turn 24s linear infinite;
}

/* The button and the footer: each in its own corner, on a tall screen one under the other. */
.end {
  display: contents;
}

@media (max-aspect-ratio: 4 / 5) {
  .mark {
    top: 47svh;
    right: 6vw;
    width: min(36vw, 17svh);
  }
  .end {
    position: absolute;
    inset: auto 6vw 24px;
    display: grid;
    gap: 24px;
  }
  .end > * {
    position: static;
  }
  .button {
    justify-content: center;
    height: 64px;
    font-size: 20px;
  }
}

/* A phone on its side: the links take two rows. */
@media (max-height: 500px) and (min-aspect-ratio: 4 / 5) {
  .button {
    bottom: 92px;
    height: 56px;
    font-size: 18px;
  }
}

@keyframes turn {
  to {
    rotate: 360deg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mark {
    animation: none;
  }
}
</style>
