<!-- File chips for the fonts and images that ship in public/. They drift apart on hover. -->
<script setup lang="ts">
import { File } from 'lucide-vue-next'

const FILES = [
  { name: 'Geist.woff2', at: 'left-[60px] top-[250px]', move: 'group-hover:-translate-x-2 group-hover:-translate-y-1' },
  { name: 'hero.webp', at: 'left-[140px] top-[330px]', move: 'group-hover:translate-x-3' },
  { name: 'logo.svg', at: 'left-20 top-[410px]', move: 'group-hover:-translate-x-1 group-hover:translate-y-1.5' },
]
</script>

<template>
  <div
    v-for="file in FILES"
    :key="file.name"
    class="absolute flex items-center gap-3 rounded-2xl bg-surface py-4 pr-[22px] pl-[18px] shadow-chip transition-transform duration-500 ease-out-soft"
    :class="[file.at, file.move]"
  >
    <span class="flex size-9 items-center justify-center rounded-[10px] bg-ice-100 text-ice-800">
      <File class="size-[18px]" />
    </span>
    <span class="flex flex-col">
      <span class="text-sm font-medium">{{ file.name }}</span>
      <span class="text-xs font-medium text-ink-subtle">public/</span>
    </span>
  </div>
</template>
