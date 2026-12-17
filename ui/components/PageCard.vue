<script setup lang="ts">
import { Monitor, Smartphone, Tablet } from 'lucide-vue-next'
import type { Breakpoint } from '../../src/core/ir.ts'
import UiBadge from './UiBadge.vue'

defineProps<{ title: string; subtitle: string; issues: number; breakpoints: Breakpoint[]; thumb?: string; selected?: boolean }>()
defineEmits<{ open: [] }>()

const ICONS = { mobile: Smartphone, tablet: Tablet, desktop: Monitor }
const ORDER: Breakpoint[] = ['mobile', 'tablet', 'desktop']
</script>

<!-- One route or overlay: a preview of its widest frame and which widths it was made from. -->
<template>
  <button
    type="button"
    class="flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-[10px] border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    :class="selected ? 'border-2 border-brand bg-surface' : 'border-line bg-surface hover:bg-hover'"
    :aria-current="selected || undefined"
    @click="$emit('open')"
  >
    <span class="relative block h-[116px] w-full shrink-0 overflow-hidden bg-inset">
      <span class="absolute top-3 left-[12%] h-[120px] w-[76%] overflow-hidden rounded bg-surface shadow-md">
        <img v-if="thumb" :src="thumb" alt="" class="size-full object-cover object-top" />
      </span>
    </span>
    <span class="flex w-full items-center gap-2 py-2.5 pr-2.5 pl-3">
      <span class="flex min-w-0 flex-1 flex-col gap-px">
        <span class="truncate font-medium">{{ title }}</span>
        <span class="truncate text-small text-fg-tertiary" :title="subtitle">{{ subtitle }}</span>
      </span>
      <span class="flex shrink-0 items-center gap-1 text-fg-tertiary">
        <UiBadge v-if="issues" tone="warning" :title="`${issues} issue${issues === 1 ? '' : 's'}`">{{ issues }}</UiBadge>
        <template v-for="bp in ORDER" :key="bp">
          <component :is="ICONS[bp]" v-if="breakpoints.includes(bp)" class="size-4" :aria-label="bp" />
        </template>
      </span>
    </span>
  </button>
</template>
