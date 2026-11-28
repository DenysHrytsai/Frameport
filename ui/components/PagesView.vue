<script setup lang="ts">
import type { ProjectView } from '../../src/core/messages.ts'
import PageCard from './PageCard.vue'

defineProps<{ project: ProjectView; thumbs: Record<string, string> }>()
defineEmits<{ open: [id: string] }>()
</script>

<template>
  <div class="pb-3">
    <h2 class="flex items-center gap-1.5 px-4 pt-3 pb-2 font-semibold">
      Pages <span class="font-normal text-fg-tertiary">{{ project.pages.length }}</span>
    </h2>
    <div class="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-2 gap-y-3.5 px-4">
      <PageCard
        v-for="page in project.pages"
        :key="page.route"
        :title="page.route"
        :subtitle="page.frames[0].title"
        :issues="page.issues"
        :breakpoints="page.frames.map((f) => f.breakpoint)"
        :thumb="thumbs[page.frames[0].id]"
        @open="$emit('open', page.route)"
      />
    </div>
    <template v-if="project.overlays.length">
      <h2 class="flex items-center gap-1.5 px-4 pt-4 pb-2 font-semibold">
        Overlays <span class="font-normal text-fg-tertiary">{{ project.overlays.length }}</span>
      </h2>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-2 gap-y-3.5 px-4">
        <PageCard
          v-for="o in project.overlays"
          :key="o.id"
          :title="o.name"
          :subtitle="o.frame"
          :issues="o.issues"
          :breakpoints="[]"
          :thumb="thumbs[o.id]"
          @open="$emit('open', o.id)"
        />
      </div>
    </template>
  </div>
</template>
