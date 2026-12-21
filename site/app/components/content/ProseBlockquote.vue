<!-- A quote in the docs is a tip: the light blue callout with the info icon. -->
<script setup lang="ts">
import { Info } from 'lucide-vue-next'
</script>

<template>
  <aside class="flex items-start gap-3 rounded-2xl bg-ice-100 px-4 py-3.5 text-sm leading-[21px] text-ice-800 [&_p]:m-0 [&_p]:text-inherit">
    <Info class="mt-px size-[18px] shrink-0" aria-hidden="true" />
    <div><slot /></div>
  </aside>
</template>
