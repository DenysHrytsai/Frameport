<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next'
import { computed } from 'vue'
import type { ProjectView } from '../../src/core/messages.ts'
import IconButton from './IconButton.vue'
import PageCard from './PageCard.vue'

const props = defineProps<{
  project: ProjectView
  thumbs: Record<string, string>
  title: string
  summary: string
  checking: boolean
  opened: string | null
}>()
defineEmits<{ open: [id: string]; check: [] }>()

// Pages by route, overlays by frame id: the ids the code view opens.
const groups = computed(() => [
  {
    label: 'Pages',
    items: props.project.pages.map((p) => ({
      id: p.route,
      title: p.route,
      subtitle: p.frames[0].title,
      issues: p.issues,
      breakpoints: p.frames.map((f) => f.breakpoint),
      thumb: props.thumbs[p.frames[0].id],
    })),
  },
  {
    label: 'Overlays',
    items: props.project.overlays.map((o) => ({
      id: o.id,
      title: o.name,
      subtitle: o.frame,
      issues: o.issues,
      breakpoints: [],
      thumb: props.thumbs[o.id],
    })),
  },
])
</script>

<template>
  <div class="flex flex-col gap-4 p-4">
    <div class="flex items-center gap-2">
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <h1 class="truncate text-title font-semibold">{{ title }}</h1>
        <p class="truncate text-small text-fg-tertiary" :title="summary">{{ summary }}</p>
      </div>
      <IconButton label="Check again" :disabled="checking" @click="$emit('check')">
        <RefreshCw :class="{ 'animate-spin': checking }" />
      </IconButton>
    </div>

    <template v-for="group in groups" :key="group.label">
      <template v-if="group.items.length">
        <h2 class="-mb-1 flex items-center gap-1.5 text-small font-medium text-fg-secondary">
          {{ group.label }} <span class="font-normal text-fg-tertiary">{{ group.items.length }}</span>
        </h2>
        <div class="grid grid-cols-2 gap-x-2 gap-y-3">
          <PageCard
            v-for="item in group.items"
            :key="item.id"
            :title="item.title"
            :subtitle="item.subtitle"
            :issues="item.issues"
            :breakpoints="item.breakpoints"
            :thumb="item.thumb"
            :selected="opened === item.id"
            @open="$emit('open', item.id)"
          />
        </div>
      </template>
    </template>
  </div>
</template>
