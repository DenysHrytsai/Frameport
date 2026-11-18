<script setup lang="ts">
import { CircleCheck, RefreshCw } from 'lucide-vue-next'
import { computed } from 'vue'
import type { Issue } from '../../src/core/lint.ts'
import IssueRow from './IssueRow.vue'

const props = defineProps<{ issues: Issue[]; checking: boolean; error: string }>()
defineEmits<{ focus: [nodeId: string]; check: [] }>()

const ORDER: Issue['group'][] = ['Notation', 'Prototype', 'Pages', 'Layout', 'Fonts', 'Unsupported', 'Naming', 'Colors']

const groups = computed(() =>
  ORDER.map((name) => ({ name, items: props.issues.filter((i) => i.group === name) })).filter((g) => g.items.length),
)
</script>

<template>
  <section class="border-t border-line pb-2">
    <h2 class="flex h-8 items-center gap-2 px-4 font-semibold">
      Issues
      <span v-if="issues.length" class="font-normal text-fg-secondary">{{ issues.length }}</span>
      <button
        type="button"
        class="ml-auto flex size-6 cursor-pointer items-center justify-center rounded-[5px] text-fg-secondary transition-colors hover:bg-bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-brand"
        title="Check again"
        aria-label="Check again"
        :disabled="checking"
        @click="$emit('check')"
      >
        <RefreshCw class="size-3.5" :class="{ 'animate-spin': checking }" :stroke-width="1.5" aria-hidden="true" />
      </button>
    </h2>

    <p v-if="error" class="px-4 pb-2 text-fg-secondary">{{ error }}</p>
    <p v-else-if="!issues.length && !checking" class="flex items-center gap-2 px-4 pb-2 text-fg-secondary">
      <CircleCheck class="size-4" :stroke-width="1.5" aria-hidden="true" />
      No issues on this page
    </p>

    <div v-for="group in groups" :key="group.name">
      <h3 class="px-4 pt-2 pb-0.5 text-fg-secondary">{{ group.name }} · {{ group.items.length }}</h3>
      <IssueRow v-for="(issue, i) in group.items" :key="i" :issue="issue" @select="$emit('focus', issue.nodeId)" />
    </div>
  </section>
</template>
