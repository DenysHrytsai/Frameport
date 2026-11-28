<script setup lang="ts">
import { CircleCheck, RefreshCw } from 'lucide-vue-next'
import { computed } from 'vue'
import type { Issue } from '../../src/core/lint.ts'
import IconButton from './IconButton.vue'
import IssueRow from './IssueRow.vue'

const props = defineProps<{ issues: Issue[]; checking: boolean; error: string }>()
defineEmits<{ focus: [nodeId: string]; check: [] }>()

const ORDER: Issue['group'][] = ['Notation', 'Prototype', 'Pages', 'Layout', 'Fonts', 'Unsupported', 'Naming', 'Colors']
const groups = computed(() =>
  ORDER.map((name) => ({ name, items: props.issues.filter((i) => i.group === name) })).filter((g) => g.items.length),
)
const summary = computed(() => {
  if (props.checking) return 'Checking…'
  const n = props.issues.length
  return n ? `${n} issue${n === 1 ? '' : 's'} on this page` : ''
})
</script>

<template>
  <section class="pb-3">
    <div class="flex h-9 items-center gap-2 pt-1 pr-2 pl-4">
      <span v-if="!summary && !error" class="flex flex-1 items-center gap-2 text-fg-secondary">
        <CircleCheck class="size-4 text-success" :stroke-width="1.5" aria-hidden="true" />
        No issues on this page
      </span>
      <span v-else class="flex-1 text-fg-secondary">{{ summary }}</span>
      <IconButton label="Check again" :disabled="checking" @click="$emit('check')">
        <RefreshCw class="size-4" :class="{ 'animate-spin': checking }" :stroke-width="1.5" />
      </IconButton>
    </div>
    <p v-if="error" class="px-4 pb-2 text-fg-secondary">{{ error }}</p>
    <div v-for="group in groups" :key="group.name">
      <h3 class="px-4 pt-2.5 pb-0.5 font-medium text-fg-secondary">{{ group.name }} · {{ group.items.length }}</h3>
      <IssueRow v-for="(issue, i) in group.items" :key="i" :issue="issue" @select="$emit('focus', issue.nodeId)" />
    </div>
  </section>
</template>
