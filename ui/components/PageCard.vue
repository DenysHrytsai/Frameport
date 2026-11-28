<script setup lang="ts">
import { Monitor, Smartphone, Tablet } from 'lucide-vue-next'
import type { Breakpoint } from '../../src/core/ir.ts'
import IssueBadge from './IssueBadge.vue'

defineProps<{ title: string; subtitle: string; issues: number; breakpoints: Breakpoint[]; thumb?: string }>()
defineEmits<{ open: [] }>()

const ICONS = { mobile: Smartphone, tablet: Tablet, desktop: Monitor }
const ORDER: Breakpoint[] = ['mobile', 'tablet', 'desktop']
</script>

<!-- One route or overlay in the gallery: a preview of its widest frame and which widths it was made from. -->
<template>
  <button
    type="button"
    class="group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    @click="$emit('open')"
  >
    <span
      class="block aspect-[220/124] w-full overflow-hidden rounded-md border border-line bg-bg-secondary transition-colors group-hover:border-fg-tertiary"
    >
      <img v-if="thumb" :src="thumb" alt="" class="size-full object-cover object-top" />
    </span>
    <span class="block w-full">
      <span class="flex items-center gap-1.5">
        <span class="min-w-0 flex-1 truncate font-medium">{{ title }}</span>
        <IssueBadge v-if="issues" :count="issues" />
      </span>
      <span class="flex items-center gap-0.5 text-fg-secondary">
        <span class="min-w-0 flex-1 truncate" :title="subtitle">{{ subtitle }}</span>
        <template v-for="bp in ORDER" :key="bp">
          <component :is="ICONS[bp]" v-if="breakpoints.includes(bp)" class="size-4 shrink-0 text-fg-tertiary" :stroke-width="1.5" :aria-label="bp" />
        </template>
      </span>
    </span>
  </button>
</template>
