<script setup lang="ts">
import { CircleCheck, RefreshCw } from 'lucide-vue-next'
import { computed } from 'vue'
import type { Issue } from '../../src/core/lint.ts'
import IssueRow from './IssueRow.vue'
import UiBadge from './UiBadge.vue'
import UiButton from './UiButton.vue'

const props = defineProps<{ issues: Issue[]; checking: boolean; error: string }>()
defineEmits<{ focus: [nodeId: string]; check: [] }>()

const ORDER: Issue['group'][] = ['Notation', 'Prototype', 'Pages', 'Layout', 'Fonts', 'Unsupported', 'Naming', 'Colors']
const groups = computed(() =>
  ORDER.map((name) => ({ name, items: props.issues.filter((i) => i.group === name) })).filter((g) => g.items.length),
)
const count = (severity: Issue['severity']) => props.issues.filter((i) => i.severity === severity).length
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
</script>

<template>
  <section class="flex flex-col gap-3 p-4">
    <div class="flex items-center gap-1.5">
      <UiBadge v-if="count('error')" tone="danger">{{ plural(count('error'), 'error') }}</UiBadge>
      <UiBadge v-if="count('warning')" tone="warning">{{ plural(count('warning'), 'warning') }}</UiBadge>
      <UiBadge v-if="count('hint')">{{ plural(count('hint'), 'note') }}</UiBadge>
      <span v-if="!issues.length && !error" class="flex items-center gap-2 text-fg-secondary">
        <CircleCheck class="size-4 text-success" aria-hidden="true" />
        {{ checking ? 'Checking…' : 'No issues on this page' }}
      </span>
      <span class="flex-1" />
      <UiButton variant="ghost" :disabled="checking" @click="$emit('check')">
        <RefreshCw :class="{ 'animate-spin': checking }" aria-hidden="true" />
        Check again
      </UiButton>
    </div>
    <p v-if="error" class="text-small text-fg-secondary">{{ error }}</p>
    <p v-else-if="issues.length" class="text-small text-fg-tertiary">
      Nothing here stops the export. Errors and warnings change how the site works; notes only say what was approximated.
    </p>
    <template v-for="group in groups" :key="group.name">
      <h2 class="flex items-center gap-1.5 text-small font-medium text-fg-secondary">
        {{ group.name }} <span class="font-normal text-fg-tertiary">{{ group.items.length }}</span>
      </h2>
      <div class="divide-y divide-line overflow-hidden rounded-[10px] border border-line bg-surface">
        <IssueRow v-for="(issue, i) in group.items" :key="i" :issue="issue" @select="$emit('focus', issue.nodeId)" />
      </div>
    </template>
  </section>
</template>
