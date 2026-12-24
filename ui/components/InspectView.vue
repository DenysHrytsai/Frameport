<script setup lang="ts">
import { ArrowRight, ChevronDown, CircleCheck, Code, Eye, Layers, LocateFixed, MousePointerClick } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import type { ProjectView, SelectedLayer } from '../../src/core/messages.ts'
import { sourcesOf } from '../../src/core/sources.ts'
import CodeView from './CodeView.vue'
import IconButton from './IconButton.vue'
import IssueRow from './IssueRow.vue'
import UiBadge from './UiBadge.vue'
import UiSegmented from './UiSegmented.vue'

// What a page, an overlay or the selected layer becomes in code.
// opened: a route or overlay id from the Pages tab; it wins over the selection until the selection changes.
const props = defineProps<{ project: ProjectView; layer: SelectedLayer | null; count: number; opened: string | null }>()
const emit = defineEmits<{ focus: [nodeId: string]; check: []; preview: [route: string] }>()

const subject = computed(() => {
  const p = props.project
  const page = props.opened ? p.pages.find((x) => x.route === props.opened) : undefined
  if (page) {
    const names = page.frames.map((f) => f.name)
    return {
      id: page.frames[0].id,
      name: page.frames[0].title || page.route,
      kind: 'Page',
      file: page.file,
      route: page.route,
      rows: [
        ['Route', page.route],
        ['Made from', names.join(', ')],
        ['File', page.file],
      ] as [string, string][],
    }
  }
  const overlay = props.opened ? p.overlays.find((x) => x.id === props.opened) : undefined
  if (overlay) {
    return {
      id: overlay.id,
      name: overlay.name,
      kind: 'Overlay',
      file: overlay.file,
      route: undefined,
      rows: [
        ['Opens as', 'overlay'],
        ['Made from', overlay.frame],
        ['File', overlay.file],
      ] as [string, string][],
    }
  }
  const l = props.layer
  if (!l) return null
  return {
    id: l.id,
    name: l.name,
    kind: l.info?.becomes ?? 'Layer',
    file: l.file,
    route: l.route,
    snippet: l.info?.code,
    rows: l.info ? ([['Becomes', l.info.becomes], ...l.info.rows] as [string, string][]) : [],
  }
})

const base = (path: string) => path.slice(path.lastIndexOf('/') + 1)
// The layer's own code first, then its page or overlay file and everything that file uses.
const files = computed(() => {
  const s = subject.value
  if (!s) return []
  const out: { name: string; code: string; path?: string }[] = 'snippet' in s && s.snippet ? [{ name: 'Layer', code: s.snippet }] : []
  if (s.file)
    for (const path of sourcesOf(props.project.files, s.file)) out.push({ name: base(path), path, code: props.project.files[path] ?? '' })
  return out
})

const mode = ref<'code' | 'preview'>('code')
function setMode(m: 'code' | 'preview') {
  if (m === 'preview' && subject.value?.route) emit('preview', subject.value.route)
}
const MODES = [
  { value: 'code' as const, label: 'Code', icon: Code },
  { value: 'preview' as const, label: 'Preview', icon: Eye },
]
const open = ref(true)
</script>

<template>
  <section v-if="!subject" class="flex flex-col items-center gap-3 px-8 py-16 text-center text-fg-secondary">
    <MousePointerClick class="size-6 text-fg-tertiary" aria-hidden="true" />
    Select a layer on the canvas, or open a page from Pages, to see the code it becomes.
  </section>
  <section v-else class="flex flex-col gap-3 p-4">
    <div class="flex items-center gap-2 rounded-[10px] border border-line bg-surface py-2 pr-2 pl-3">
      <span class="text-small text-fg-tertiary">Selected</span>
      <span class="min-w-0 flex-1 truncate font-medium" :title="subject.name">{{ subject.name }}</span>
      <UiBadge tone="strong" class="max-w-[40%] truncate">{{ subject.kind }}</UiBadge>
      <IconButton label="Show in Figma" @click="$emit('focus', subject.id)">
        <LocateFixed class="text-fg-tertiary" />
      </IconButton>
    </div>
    <p v-if="!opened && count > 1" class="-mt-1 text-small text-fg-tertiary">{{ count }} layers selected, showing the first</p>

    <div class="flex items-center gap-2">
      <span class="flex h-8 items-center gap-1.5 rounded-full border border-line bg-inset px-2.5 text-small font-medium">
        <svg viewBox="0 0 24 24" class="size-4" aria-hidden="true">
          <path
            fill="#00DC82"
            d="M13.46 19.98h8.03c.26 0 .5-.07.73-.19.22-.12.4-.3.53-.51.13-.21.2-.45.2-.7 0-.24-.07-.48-.2-.69l-5.4-9.27a1.4 1.4 0 0 0-.53-.51 1.48 1.48 0 0 0-1.46 0 1.4 1.4 0 0 0-.53.51l-1.38 2.37-2.69-4.64a1.4 1.4 0 0 0-.53-.51 1.48 1.48 0 0 0-1.46 0 1.4 1.4 0 0 0-.53.51L1.3 17.89c-.13.21-.2.45-.2.69 0 .25.07.49.2.7.13.21.31.39.53.51.23.12.47.19.73.19h5.04c2 0 3.47-.87 4.48-2.58l2.46-4.24 1.32-2.26 3.95 6.8h-5.27l-1.08 2.28Zm-5.7-2.28H4.24l5.27-9.07 2.63 4.54-1.76 3.03c-.67 1.1-1.43 1.5-2.62 1.5Z"
          />
        </svg>
        Nuxt 4 · Tailwind v4
      </span>
      <span class="flex-1" />
      <UiSegmented v-if="subject.route" :model-value="mode" :options="MODES" @update:model-value="setMode" />
    </div>

    <CodeView v-if="files.length" :files="files" />
    <div v-else-if="!subject.rows.length" class="flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 py-2.5 text-fg-secondary">
      <span class="flex-1">Not in the last check: it changed, or it isn't exported.</span>
      <button type="button" class="cursor-pointer rounded-full px-2.5 py-0.5 font-medium text-fg hover:bg-hover" @click="$emit('check')">Check</button>
    </div>

    <template v-if="subject.rows.length">
      <button
        type="button"
        class="flex h-11 cursor-pointer items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3.5 font-medium focus-visible:outline-2 focus-visible:outline-focus"
        :aria-expanded="open"
        @click="open = !open"
      >
        <Layers class="size-4 text-fg-secondary" aria-hidden="true" />
        <span class="flex-1 text-left">Becomes</span>
        <ChevronDown class="size-4 text-fg-tertiary transition-transform" :class="{ 'rotate-180': open }" aria-hidden="true" />
      </button>
      <dl v-if="open" class="rounded-[10px] border border-line bg-surface px-3 py-1">
        <div v-for="[label, value] in subject.rows" :key="label" class="flex items-center gap-2 py-2">
          <dt class="w-[130px] shrink-0 text-small text-fg-secondary">{{ label }}</dt>
          <ArrowRight class="size-4 shrink-0 text-fg-tertiary" aria-hidden="true" />
          <dd class="min-w-0 flex-1 font-mono text-small break-words text-fg-brand">{{ value }}</dd>
        </div>
      </dl>
    </template>

    <template v-if="!opened && layer">
      <div v-if="layer.issues.length" class="divide-y divide-line overflow-hidden rounded-[10px] border border-line bg-surface">
        <IssueRow v-for="(issue, i) in layer.issues" :key="i" :issue="issue" hide-name @select="$emit('focus', issue.nodeId)" />
      </div>
      <p v-else-if="layer.info" class="flex items-center gap-2 text-small text-fg-secondary">
        <CircleCheck class="size-4 text-success" aria-hidden="true" />
        No issues with this layer
      </p>
    </template>
  </section>
</template>
