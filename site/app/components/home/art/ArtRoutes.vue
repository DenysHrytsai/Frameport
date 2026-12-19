<!-- Three stacked page frames, each with its route. They fan out when the card is hovered. -->
<script setup lang="ts">
// Back to front: the last one is drawn on top.
const PAGES = [
  { route: '/about', at: 'left-[108px] top-[350px]', fan: 'group-hover:translate-x-3 group-hover:translate-y-3' },
  { route: '/catalog', at: 'left-[86px] top-[280px]', fan: '' },
  { route: '/', at: 'left-[64px] top-[210px]', fan: 'group-hover:-translate-x-3 group-hover:-translate-y-3' },
]
</script>

<template>
  <div
    v-for="page in PAGES"
    :key="page.route"
    class="absolute flex w-[290px] flex-col gap-2.5 rounded-2xl bg-surface px-4 py-3.5 shadow-page transition-transform duration-500 ease-out-soft"
    :class="[page.at, page.fan]"
  >
    <div class="flex items-center gap-1.5">
      <span v-for="n in 3" :key="n" class="size-[7px] rounded-full bg-line-strong" />
      <span class="rounded-md bg-ice-50 px-2 py-0.5 font-mono text-sm text-ice-800">{{ page.route }}</span>
    </div>
    <span class="h-2.5 w-[200px] rounded bg-line-strong" />
    <span class="h-2 w-[150px] rounded bg-line" />
    <span class="h-[70px] w-[240px] rounded bg-hover" />
  </div>
</template>
