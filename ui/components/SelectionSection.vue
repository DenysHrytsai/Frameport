<script setup lang="ts">
import { CircleCheck, Component, Frame, Group, Image, PenTool, Square, Type } from 'lucide-vue-next'
import { computed } from 'vue'
import type { SelectedLayer } from '../../src/core/messages.ts'
import IssueRow from './IssueRow.vue'

const props = defineProps<{ layer: SelectedLayer | null; count: number }>()
defineEmits<{ focus: [nodeId: string]; check: [] }>()

const ICONS: Record<string, typeof Frame> = {
  FRAME: Frame,
  SECTION: Frame,
  TEXT: Type,
  INSTANCE: Component,
  COMPONENT: Component,
  COMPONENT_SET: Component,
  GROUP: Group,
  VECTOR: PenTool,
  BOOLEAN_OPERATION: PenTool,
}
const icon = computed(() => ICONS[props.layer?.figmaType ?? ''] ?? (props.layer?.info?.becomes === 'Image' ? Image : Square))
</script>

<template>
  <section class="border-t border-line pb-2">
    <h2 class="flex h-8 items-center px-4 font-semibold">
      Selection
      <span v-if="count > 1" class="ml-auto font-normal text-fg-secondary">{{ count }} layers, showing the first</span>
    </h2>

    <p v-if="!layer" class="px-4 pb-2 text-fg-secondary">Select a layer to see what it becomes in code.</p>

    <template v-else>
      <div class="flex h-7 items-center gap-2 px-4">
        <component :is="icon" class="size-4 shrink-0 text-fg-secondary" :stroke-width="1.5" aria-hidden="true" />
        <span class="truncate font-medium" :title="layer.name">{{ layer.name }}</span>
      </div>

      <template v-if="layer.info">
        <div class="px-4 pt-1">
          <code
            class="block truncate rounded-[5px] bg-bg-secondary px-2 py-1.5 font-mono text-[11px] text-fg"
            :title="layer.info.code"
          >{{ layer.info.code }}</code>
        </div>
        <dl class="px-4 pt-1.5">
          <div class="flex h-6 items-center gap-3">
            <dt class="w-[84px] shrink-0 text-fg-secondary">Becomes</dt>
            <dd class="truncate">{{ layer.info.becomes }}</dd>
          </div>
          <div v-for="[label, value] in layer.info.rows" :key="label" class="flex h-6 items-center gap-3">
            <dt class="w-[84px] shrink-0 text-fg-secondary">{{ label }}</dt>
            <dd class="truncate" :title="value">{{ value }}</dd>
          </div>
        </dl>
      </template>

      <div v-else class="flex items-center gap-2 px-4 py-1.5 text-fg-secondary">
        <span class="flex-1">Not in the last check: it changed, or it isn't exported.</span>
        <button type="button" class="cursor-pointer rounded-[5px] px-1.5 py-0.5 text-fg hover:bg-bg-hover" @click="$emit('check')">Check</button>
      </div>

      <div class="pt-1">
        <IssueRow v-for="(issue, i) in layer.issues" :key="i" :issue="issue" hide-name @select="$emit('focus', issue.nodeId)" />
        <p v-if="layer.info && !layer.issues.length" class="flex items-center gap-2 px-4 py-1 text-fg-secondary">
          <CircleCheck class="size-4" :stroke-width="1.5" aria-hidden="true" />
          No issues with this layer
        </p>
      </div>
    </template>
  </section>
</template>
