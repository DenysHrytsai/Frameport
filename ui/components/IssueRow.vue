<script setup lang="ts">
import { Info, LocateFixed, TriangleAlert } from 'lucide-vue-next'
import type { Issue } from '../../src/core/lint.ts'

defineProps<{ issue: Issue; hideName?: boolean }>()
defineEmits<{ select: [] }>()
</script>

<!-- One issue. Clicking selects the layer in Figma. -->
<template>
  <button
    type="button"
    class="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
    :title="`${issue.nodeName}\n${issue.message}`"
    @click="$emit('select')"
  >
    <TriangleAlert v-if="issue.severity !== 'hint'" class="size-4 shrink-0" :class="issue.severity === 'error' ? 'text-danger' : 'text-warning'" :aria-label="issue.severity" />
    <Info v-else class="size-4 shrink-0 text-fg-tertiary" aria-label="note" />
    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span class="line-clamp-2 font-medium">{{ issue.message }}</span>
      <span v-if="!hideName" class="truncate text-small text-fg-tertiary">{{ issue.nodeName }}</span>
    </span>
    <LocateFixed class="size-4 shrink-0 text-fg-tertiary" aria-hidden="true" />
  </button>
</template>
