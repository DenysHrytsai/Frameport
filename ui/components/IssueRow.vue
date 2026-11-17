<script setup lang="ts">
import type { Issue } from '../../src/core/lint.ts'

defineProps<{ issue: Issue; hideName?: boolean }>()
defineEmits<{ select: [] }>()
</script>

<!-- One issue. Clicking selects the layer in Figma. Severity is a quiet dot, not a color. -->
<template>
  <button
    type="button"
    class="flex w-full cursor-pointer items-start gap-2.5 px-4 py-1.5 text-left transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
    :title="`${issue.nodeName}\n${issue.message}`"
    @click="$emit('select')"
  >
    <span
      class="mt-[5px] size-1.5 shrink-0 rounded-full"
      :class="{
        'bg-fg': issue.severity === 'error',
        'bg-fg-secondary': issue.severity === 'warning',
        'border border-fg-tertiary': issue.severity === 'hint',
      }"
      :aria-label="issue.severity"
    />
    <span class="min-w-0 flex-1">
      <span v-if="!hideName" class="block truncate font-medium">{{ issue.nodeName }}</span>
      <span class="line-clamp-2 text-fg-secondary">{{ issue.message }}</span>
    </span>
  </button>
</template>
