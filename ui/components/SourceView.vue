<script setup lang="ts">
import {
  Check,
  ChevronLeft,
  Component,
  Copy,
  FileCode,
  Layers,
  LocateFixed,
  Monitor,
  Smartphone,
  Tablet,
  ZoomIn,
  ZoomOut,
} from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import type { Breakpoint } from '../../src/core/ir.ts'
import { sourcesOf } from '../../src/core/sources.ts'
import type { PreviewPayload } from '../preview/compile.ts'
import PreviewFrame from '../preview/PreviewFrame.vue'
import CodeBlock from './CodeBlock.vue'
import IconButton from './IconButton.vue'
import IssueBadge from './IssueBadge.vue'

const props = defineProps<{
  title: string
  file: string
  files: Record<string, string>
  issues: number
  frames?: { name: string; breakpoint: Breakpoint; width: number }[] // a page's designs; none for an overlay (no Site view)
  preview: { payload: PreviewPayload; assets: Record<string, Uint8Array | string> } | null
  progress: string
}>()
const emit = defineEmits<{ back: []; focus: []; issues: []; load: []; navigate: [route: string] }>()

// Site: the generated project running live; Code: its files.
const mode = ref<'site' | 'code'>(props.frames ? 'site' : 'code')
watch(
  mode,
  (m) => {
    if (m === 'site' && !props.preview) emit('load')
  },
  { immediate: true },
)
const ICONS = { mobile: Smartphone, tablet: Tablet, desktop: Monitor }
const widths = computed(() => [...(props.frames ?? [])].sort((a, b) => a.width - b.width))
const width = ref(Math.round(props.frames?.[0]?.width ?? 1440))
const ZOOMS = [0.25, 0.5, 0.75, 1] // of the size that fits the panel
const zoom = ref(1)
const zoomBy = (step: number) => {
  zoom.value = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(zoom.value) + step))]
}
const path = ref(props.title)
watch(path, (p) => emit('navigate', p.split('#')[0] || '/'))
const address = ref(path.value)
watch(path, (p) => {
  address.value = p
})
// "Catalog, Catalog Tablet and Catalog Mobile"
const origin = computed(() => {
  const names = (props.frames ?? []).map((f) => f.name)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
})

// The page (or overlay) file first, then everything it pulls in.
const sources = computed(() => sourcesOf(props.files, props.file))
const current = ref(props.file)
watch(
  () => props.file,
  (f) => {
    current.value = f
  },
)
const code = computed(() => props.files[current.value] ?? '')

const KINDS: [string, string][] = [
  ['app/pages/', 'Page'],
  ['app/components/sections/', 'Section'],
  ['app/components/ui/', 'Component'],
  ['app/components/overlays/', 'Overlay'],
  ['app/layouts/', 'Layout'],
  ['app/composables/', 'Composable'],
]
const kind = (path: string) => KINDS.find(([dir]) => path.startsWith(dir))?.[1] ?? ''
const icon = (path: string) => (path.startsWith('app/layouts/') ? Layers : path.startsWith('app/components/') ? Component : FileCode)
const short = (path: string) => path.replace(/^app\//, '')
const base = (path: string) => path.slice(path.lastIndexOf('/') + 1)

// navigator.clipboard is blocked in Figma's plugin iframe; the old way works there.
const copied = ref(false)
function copy() {
  const area = document.createElement('textarea')
  area.value = code.value
  document.body.append(area)
  area.select()
  document.execCommand('copy')
  area.remove()
  copied.value = true
  setTimeout(() => (copied.value = false), 1200)
}
</script>

<template>
  <div class="flex flex-col" :class="mode === 'site' ? 'h-full' : 'min-h-full'">
    <div class="sticky top-0 z-10 flex h-10 shrink-0 items-center gap-1 border-b border-line bg-bg px-2">
      <IconButton label="Back to pages" @click="$emit('back')">
        <ChevronLeft class="size-4" :stroke-width="1.5" />
      </IconButton>
      <button type="button" class="cursor-pointer font-medium text-fg-secondary hover:text-fg" @click="$emit('back')">Pages</button>
      <span class="text-fg-tertiary">/</span>
      <span class="min-w-0 flex-1 truncate font-semibold">{{ title }}</span>
      <template v-if="frames">
        <button
          v-for="m in ['site', 'code'] as const"
          :key="m"
          type="button"
          class="flex h-6 cursor-pointer items-center rounded-[5px] px-2 capitalize transition-colors focus-visible:outline-2 focus-visible:outline-brand"
          :class="mode === m ? 'bg-bg-secondary font-semibold text-fg' : 'font-medium text-fg-secondary hover:text-fg'"
          :aria-pressed="mode === m"
          @click="mode = m"
        >
          {{ m }}
        </button>
        <span class="w-1" />
      </template>
      <button v-if="issues" type="button" class="cursor-pointer rounded-[5px] px-1 hover:bg-bg-hover" @click="$emit('issues')">
        <IssueBadge :count="issues" />
      </button>
      <IconButton label="Select the frame in Figma" @click="$emit('focus')">
        <LocateFixed class="size-4" :stroke-width="1.5" />
      </IconButton>
    </div>

    <!-- v-show: the site keeps its state (cart, open menu) while the code is shown. -->
    <div v-if="frames" v-show="mode === 'site'" class="flex min-h-0 flex-1 flex-col gap-2 px-4 pt-3 pb-3">
      <div class="flex items-center gap-0.5">
        <input
          v-model="address"
          aria-label="Address"
          class="mr-1.5 h-6 min-w-0 flex-1 rounded-[5px] bg-bg-secondary px-2 text-fg outline-none focus:outline-1 focus:outline-brand"
          @keydown.enter="path = address.startsWith('/') ? address : `/${address}`"
        />
        <IconButton label="Zoom out" :disabled="zoom === ZOOMS[0]" @click="zoomBy(-1)">
          <ZoomOut class="size-4" :stroke-width="1.5" />
        </IconButton>
        <IconButton label="Zoom in" :disabled="zoom === ZOOMS.at(-1)" @click="zoomBy(1)">
          <ZoomIn class="size-4" :stroke-width="1.5" />
        </IconButton>
        <span class="mx-1 h-4 w-px bg-line" />
        <IconButton
          v-for="f in widths"
          :key="f.width"
          :label="`${f.breakpoint} · ${Math.round(f.width)}`"
          :active="width === Math.round(f.width)"
          @click="width = Math.round(f.width)"
        >
          <component :is="ICONS[f.breakpoint]" class="size-4" :stroke-width="1.5" />
        </IconButton>
      </div>
      <PreviewFrame v-if="preview" v-model:path="path" :payload="preview.payload" :assets="preview.assets" :width="width" :zoom="zoom" />
      <div v-else class="flex flex-1 items-center justify-center rounded-md border border-line text-fg-secondary">
        {{ progress || 'Building the site…' }}
      </div>
      <p class="truncate text-fg-secondary">Generated from {{ origin }} · links and menus work</p>
    </div>

    <template v-if="mode === 'code'">
    <ul class="pt-1.5">
      <li v-for="path in sources" :key="path">
        <button
          type="button"
          class="flex h-[26px] w-full cursor-pointer items-center gap-2 px-4 text-left transition-colors"
          :class="path === current ? 'bg-bg-selected' : 'hover:bg-bg-hover'"
          @click="current = path"
        >
          <component :is="icon(path)" class="size-4 shrink-0" :class="path === current ? 'text-brand' : 'text-fg-secondary'" :stroke-width="1.5" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate" :class="{ 'font-medium': path === current }" :title="path">{{ short(path) }}</span>
          <span class="shrink-0 text-fg-tertiary">{{ kind(path) }}</span>
        </button>
      </li>
    </ul>

    <div class="flex items-center gap-1.5 pt-3 pr-2 pb-1.5 pl-4">
      <span class="font-semibold">{{ base(current) }}</span>
      <span class="flex-1 text-fg-tertiary">{{ code.split('\n').length }} lines</span>
      <IconButton :label="copied ? 'Copied' : 'Copy code'" @click="copy">
        <component :is="copied ? Check : Copy" class="size-4" :stroke-width="1.5" />
      </IconButton>
    </div>
    <div class="px-4 pb-3">
      <CodeBlock :code="code" />
    </div>
    </template>
  </div>
</template>
