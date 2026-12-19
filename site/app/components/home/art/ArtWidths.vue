<!-- Desktop, tablet and phone frames with their widths; on hover they slide together into
     the one responsive page (the check). -->
<script setup lang="ts">
import { Check } from 'lucide-vue-next'

const SCREENS = [
  { width: '1440', box: 'left-10 top-[230px] h-[150px] w-[220px]', label: 'left-[133px] top-[390px]', move: 'group-hover:translate-x-4' },
  { width: '768', box: 'left-[230px] top-[260px] h-[150px] w-[110px]', label: 'left-[272px] top-[420px]', move: '' },
  { width: '390', box: 'left-[320px] top-[300px] h-[116px] w-16', label: 'left-[339px] top-[426px]', move: 'group-hover:-translate-x-4' },
]
</script>

<template>
  <template v-for="screen in SCREENS" :key="screen.width">
    <span
      class="absolute rounded-tile border-2 border-line-strong bg-surface transition-transform duration-500 ease-out-soft"
      :class="[screen.box, screen.move]"
    />
    <span class="absolute font-mono text-sm text-ink-muted" :class="screen.label">{{ screen.width }}</span>
  </template>
  <span
    class="absolute top-[452px] left-[182px] flex size-14 items-center justify-center rounded-full bg-ice-300 text-ice-800 transition-transform duration-500 ease-out-soft group-hover:scale-110"
  >
    <Check class="size-[26px]" />
  </span>
</template>
