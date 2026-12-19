<!-- A terminal running the exported project, and how fast it is ready. The lines appear one
     after another as the row scrolls in. -->
<script setup lang="ts">
import { Check } from 'lucide-vue-next'

const LINES = ['$ npm install', '$ npm run dev', '\u00a0']
</script>

<template>
  <div class="absolute top-[243px] left-9 flex w-[348px] flex-col gap-2.5 rounded-[18px] border border-line bg-surface px-6 pt-5 pb-6 font-mono text-sm leading-[22px]">
    <div class="flex gap-1.5 pb-1.5">
      <span v-for="n in 3" :key="n" class="size-[9px] rounded-full bg-line-strong" />
    </div>
    <p v-for="(line, i) in LINES" :key="i" class="line" :style="{ '--n': i }">{{ line }}</p>
    <p class="line text-code-string" style="--n: 3">➜ Local: localhost:3000</p>
  </div>
  <p class="line absolute top-[468px] left-9 flex h-9 items-center gap-2 rounded-full bg-hover pr-3.5 pl-3 text-sm font-medium" style="--n: 4">
    <Check class="size-4" />
    Ready in 1.2 s
  </p>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .line {
      animation: type-in linear both;
      animation-timeline: --rail;
      animation-range: entry calc(40% + var(--n) * 10%) entry calc(50% + var(--n) * 10%);
    }
  }
}

@keyframes type-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
</style>
