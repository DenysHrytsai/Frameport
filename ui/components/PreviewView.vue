<script setup lang="ts">
import { Check, ChevronDown, Monitor, Smartphone, Tablet } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import type { ProjectView } from '../../src/core/messages.ts'
import type { PreviewPayload } from '../preview/compile.ts'
import PreviewFrame from '../preview/PreviewFrame.vue'
import UiSegmented from './UiSegmented.vue'

// The generated site running live: links, menus and overlays work.
const props = defineProps<{
  project: ProjectView
  preview: { payload: PreviewPayload; assets: Record<string, Uint8Array | string> } | null
  progress: string
}>()
const route = defineModel<string>('route', { required: true })

const ICONS = { mobile: Smartphone, tablet: Tablet, desktop: Monitor }
const page = computed(() => props.project.pages.find((p) => p.route === route.value) ?? props.project.pages[0])
const widths = computed(() =>
  [...page.value.frames]
    .sort((a, b) => a.width - b.width)
    .map((f) => ({ value: Math.round(f.width), title: `${f.breakpoint} · ${Math.round(f.width)}`, icon: ICONS[f.breakpoint] })),
)
const width = ref(Math.round(page.value.frames[0].width))
watch(page, (p) => {
  if (!p.frames.some((f) => Math.round(f.width) === width.value)) width.value = Math.round(p.frames[0].width)
})

// The site's own address: a route plus maybe #section. Following a link inside updates the route.
const path = ref(route.value)
watch(path, (p) => {
  const r = p.split('#')[0] || '/'
  if (props.project.pages.some((x) => x.route === r)) route.value = r
})
watch(route, (r) => {
  if ((path.value.split('#')[0] || '/') !== r) path.value = r
})

// The page menu opens under its button.
const trigger = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const menuOpen = ref(false)
const menuAt = ref({})
function onToggle(e: Event) {
  menuOpen.value = (e as ToggleEvent).newState === 'open'
  if (!menuOpen.value || !trigger.value) return
  const r = trigger.value.getBoundingClientRect()
  menuAt.value = { top: `${r.bottom + 4}px`, left: `${r.left}px`, maxWidth: `${window.innerWidth - r.left - 8}px` }
  menu.value?.querySelector<HTMLElement>('[aria-selected=true]')?.focus()
}
function pick(r: string) {
  route.value = r
  menu.value?.hidePopover()
}

const ZOOMS = [1, 0.75, 0.5, 0.25] // of the size that fits the panel
const zoom = ref(1)
const scale = ref(1)
const nextZoom = () => {
  zoom.value = ZOOMS[(ZOOMS.indexOf(zoom.value) + 1) % ZOOMS.length]
}
</script>

<template>
  <div class="flex h-full flex-col">
    <div class="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
      <button
        ref="trigger"
        type="button"
        popovertarget="pages-menu"
        aria-haspopup="listbox"
        :aria-expanded="menuOpen"
        aria-label="Page"
        class="flex h-8 min-w-0 cursor-pointer items-center gap-1.5 rounded-full border bg-inset pr-2.5 pl-3 focus-visible:outline-2 focus-visible:outline-focus"
        :class="menuOpen ? 'border-focus' : 'border-line hover:border-line-strong'"
      >
        <span class="font-mono text-small text-fg-brand">/</span>
        <span class="truncate text-small font-medium">{{ page.frames[0].title || page.route }}</span>
        <ChevronDown class="size-4 shrink-0 text-fg-tertiary transition-transform" :class="{ 'rotate-180': menuOpen }" aria-hidden="true" />
      </button>
      <!-- A native popover: closes on Esc and on a click outside. -->
      <div
        id="pages-menu"
        ref="menu"
        popover
        role="listbox"
        aria-label="Pages"
        class="inset-auto m-0 max-h-72 w-72 overflow-y-auto rounded-[20px] border border-line bg-surface p-1 text-fg shadow-xl"
        :style="menuAt"
        @toggle="onToggle"
      >
        <button
          v-for="p in project.pages"
          :key="p.route"
          type="button"
          role="option"
          :aria-selected="p.route === page.route"
          class="flex h-8 w-full cursor-pointer items-center gap-2 rounded-full px-3 text-left text-small hover:bg-hover focus-visible:bg-hover focus-visible:outline-none"
          :class="{ 'bg-hover': p.route === page.route }"
          @click="pick(p.route)"
        >
          <span class="max-w-[45%] shrink-0 truncate font-mono text-fg-brand">{{ p.route }}</span>
          <span class="min-w-0 flex-1 truncate" :class="p.route === page.route ? 'font-medium' : 'text-fg-secondary'">{{ p.frames[0].title }}</span>
          <Check v-if="p.route === page.route" class="size-4 shrink-0 text-fg-brand" aria-hidden="true" />
        </button>
      </div>
      <span class="flex-1" />
      <UiSegmented v-if="widths.length > 1" v-model="width" :options="widths" />
      <button
        type="button"
        class="h-8 w-11 shrink-0 cursor-pointer rounded-full text-small font-medium text-fg-secondary hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
        title="Zoom"
        @click="nextZoom"
      >
        {{ Math.round(scale * 100) }}%
      </button>
    </div>
    <div class="flex min-h-0 flex-1 flex-col bg-inset p-4">
      <PreviewFrame
        v-if="preview"
        v-model:path="path"
        :payload="preview.payload"
        :assets="preview.assets"
        :width="width"
        :zoom="zoom"
        @scale="scale = $event"
      />
      <div v-else class="flex flex-1 items-center justify-center text-fg-secondary">{{ progress || 'Building the site…' }}</div>
    </div>
  </div>
</template>
