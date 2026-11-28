<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next'

defineProps<{ count: number }>()
</script>

<template>
  <span class="flex shrink-0 items-center gap-[3px] font-medium text-warning" :title="`${count} issue${count === 1 ? '' : 's'}`">
    <TriangleAlert class="size-4" :stroke-width="1.5" aria-hidden="true" />
    {{ count }}
  </span>
</template>
