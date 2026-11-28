<script setup lang="ts">
import { CircleCheck, Component, Frame, Group, Image, LocateFixed, PenTool, Square, Type } from 'lucide-vue-next'
import { computed } from 'vue'
import type { SelectedLayer } from '../../src/core/messages.ts'
import CodeBlock from './CodeBlock.vue'
import IconButton from './IconButton.vue'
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

<!-- What the selected layer becomes in code. -->
<template>
  <section class="pb-3">
    <p v-if="!layer" class="px-4 pt-3 text-fg-secondary">Select a layer to see what it becomes in code.</p>
    <template v-else>
      <div class="flex h-9 items-center gap-2 pt-1 pr-2 pl-4">
        <component :is="icon" class="size-4 shrink-0 text-fg-secondary" :stroke-width="1.5" aria-hidden="true" />
        <span class="min-w-0 flex-1 truncate font-semibold" :title="layer.name">{{ layer.name }}</span>
        <IconButton label="Show in Figma" @click="$emit('focus', layer.id)">
          <LocateFixed class="size-4" :stroke-width="1.5" />
        </IconButton>
      </div>
      <p v-if="count > 1" class="px-4 pb-1 text-fg-tertiary">{{ count }} layers selected, showing the first</p>
      <template v-if="layer.info">
        <div class="px-4 pt-1">
          <CodeBlock :code="layer.info.code" class="truncate" :title="layer.info.code" />
        </div>
        <dl class="pt-1.5">
          <div class="flex h-6 items-center gap-3 px-4">
            <dt class="w-[84px] shrink-0 text-fg-secondary">Becomes</dt>
            <dd class="truncate">{{ layer.info.becomes }}</dd>
          </div>
          <div v-for="[label, value] in layer.info.rows" :key="label" class="flex h-6 items-center gap-3 px-4">
            <dt class="w-[84px] shrink-0 text-fg-secondary">{{ label }}</dt>
            <dd class="truncate" :title="value">{{ value }}</dd>
          </div>
        </dl>
      </template>
      <div v-else class="flex items-center gap-2 px-4 py-1.5 text-fg-secondary">
        <span class="flex-1">Not in the last check: it changed, or it isn't exported.</span>
        <button type="button" class="cursor-pointer rounded-[5px] px-1.5 py-0.5 text-fg hover:bg-bg-hover" @click="$emit('check')">Check</button>
      </div>
      <div class="pt-2">
        <IssueRow v-for="(issue, i) in layer.issues" :key="i" :issue="issue" hide-name @select="$emit('focus', issue.nodeId)" />
        <p v-if="layer.info && !layer.issues.length" class="flex items-center gap-2 px-4 py-1 text-fg-secondary">
          <CircleCheck class="size-4 text-success" :stroke-width="1.5" aria-hidden="true" />
          No issues with this layer
        </p>
      </div>
    </template>
  </section>
</template>
