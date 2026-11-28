<script setup lang="ts">
import { BookOpen, Download, SlidersHorizontal } from 'lucide-vue-next'
import { computed, ref, shallowRef } from 'vue'
import type { Issue } from '../src/core/lint.ts'
import type { ProjectView, SelectedLayer } from '../src/core/messages.ts'
import FrameportLogo from './components/FrameportLogo.vue'
import IconButton from './components/IconButton.vue'
import IssuesSection from './components/IssuesSection.vue'
import OnboardingView from './components/OnboardingView.vue'
import PagesView from './components/PagesView.vue'
import SelectionSection from './components/SelectionSection.vue'
import SettingsView from './components/SettingsView.vue'
import SourceView from './components/SourceView.vue'
import { download, onMessage, send, zip } from './plugin.ts'
import { compileProject, type PreviewPayload } from './preview/compile.ts'

const DOCS_URL = 'https://github.com/DenysHrytsai/Frameport/blob/main/docs/notation.md'

const exporting = ref(false)
const progress = ref('')
const status = ref('')
const checking = ref(true)
const checkError = ref('')
const project = ref<ProjectView | null>(null)
const thumbs = ref<Record<string, string>>({}) // frame id -> object URL of its preview
const issues = ref<Issue[]>([])
const layer = ref<SelectedLayer | null>(null)
const count = ref(0)

const tab = ref<'pages' | 'inspect' | 'issues'>('pages')
const opened = ref<string | null>(null) // route or overlay id shown in the code view
// The project with real images, compiled for the live preview; built once per check, on demand.
const preview = shallowRef<{ payload: PreviewPayload; assets: Record<string, Uint8Array | string> } | null>(null)
const previewing = ref(false)
const settingsOpen = ref(false)
const name = ref('')
const selectionOnly = ref(false)
const bench = ref(false) // Figma screenshots of the frames in the zip, for scripts/bench.ts

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const summary = computed(() => {
  if (status.value) return status.value
  const p = project.value
  if (!p) return ''
  const parts = [plural(p.pages.length, 'page')]
  if (p.overlays.length) parts.push(plural(p.overlays.length, 'overlay'))
  if (issues.value.length) parts.push(plural(issues.value.length, 'issue'))
  return parts.join(' · ')
})

// The page or overlay open in the code view.
const source = computed(() => {
  const p = project.value
  if (!p || !opened.value) return null
  const page = p.pages.find((x) => x.route === opened.value)
  if (page) return { title: page.route, file: page.file, frameId: page.frames[0].id, issues: page.issues, frames: page.frames }
  const o = p.overlays.find((x) => x.id === opened.value)
  return o ? { title: o.name, file: o.file, frameId: o.id, issues: o.issues } : null
})

// "Exporting images 12/81…" -> 15%
const percent = computed(() => {
  const m = /(\d+)\/(\d+)/.exec(progress.value)
  return m ? Math.round((Number(m[1]) / Math.max(1, Number(m[2]))) * 100) : null
})

function exportProject() {
  exporting.value = true
  status.value = ''
  progress.value = 'Reading the design…'
  send({ type: 'export', name: name.value.trim() || undefined, selection: selectionOnly.value, bench: bench.value })
}

function loadPreview() {
  if (previewing.value || preview.value) return
  previewing.value = true
  progress.value = 'Building the site…'
  send({ type: 'preview' })
}

function check() {
  checking.value = true
  send({ type: 'check' })
}

const focus = (nodeId: string) => send({ type: 'focus', nodeId })
const dump = () => send({ type: 'dump' })

onMessage(async (msg) => {
  switch (msg.type) {
    case 'progress':
      progress.value = msg.message
      return
    case 'check':
      checking.value = false
      issues.value = msg.issues
      project.value = msg.project
      checkError.value = msg.error ?? ''
      for (const url of Object.values(thumbs.value)) URL.revokeObjectURL(url)
      thumbs.value = {}
      preview.value = null
      if (!source.value) opened.value = null
      return
    case 'preview':
      previewing.value = false
      try {
        preview.value = { payload: compileProject(msg.files), assets: msg.assets }
      } catch (e) {
        status.value = `Couldn't prepare the preview: ${e instanceof Error ? e.message : String(e)}`
      }
      return
    case 'thumb':
      thumbs.value = { ...thumbs.value, [msg.id]: URL.createObjectURL(new Blob([msg.png as BlobPart], { type: 'image/png' })) }
      return
    case 'selection':
      layer.value = msg.layer
      count.value = msg.count
      return
    case 'files':
      try {
        progress.value = 'Zipping…'
        download(await zip(msg.files), `${msg.name}.zip`)
        status.value = msg.warnings ? `Exported ${msg.name}.zip · ${msg.warnings} warnings inside` : `Exported ${msg.name}.zip`
      } catch (e) {
        status.value = `Couldn't save the zip: ${e instanceof Error ? e.message : String(e)}`
      } finally {
        exporting.value = false
      }
      return
    case 'dump':
      download(new Blob([msg.json], { type: 'application/json' }), 'frameport-dump.json')
      status.value = `Dump saved (${Math.round(msg.json.length / 1024)} KB)`
      return
    case 'error':
      exporting.value = false
      previewing.value = false
      checking.value = false
      status.value = msg.message
  }
})

function showTab(t: typeof tab.value) {
  tab.value = t
  opened.value = null
  settingsOpen.value = false
}

// Drag the corner to resize the window; the plugin remembers the size.
function startResize(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
  const move = (ev: PointerEvent) => send({ type: 'resize', width: ev.clientX + 6, height: ev.clientY + 6 })
  const stop = () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', stop)
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', stop)
}

const TABS = [
  { id: 'pages', label: 'Pages' },
  { id: 'inspect', label: 'Inspect' },
  { id: 'issues', label: 'Issues' },
] as const
const tabCount = (id: (typeof TABS)[number]['id']) =>
  id === 'pages' ? project.value?.pages.length : id === 'issues' ? issues.value.length || undefined : undefined
</script>

<template>
  <div class="flex h-screen flex-col">
    <header class="flex h-10 shrink-0 items-center gap-2 pr-2 pl-4">
      <FrameportLogo class="size-4 shrink-0" />
      <span class="flex-1 font-semibold">Frameport</span>
      <button
        type="button"
        class="relative flex h-6 max-w-[65%] cursor-pointer items-center gap-1 overflow-hidden rounded-[5px] bg-brand px-2 font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-default"
        :disabled="exporting || !project"
        :class="{ 'opacity-40': !project && !exporting }"
        @click="exportProject"
      >
        <span
          v-if="exporting && percent !== null"
          class="absolute inset-y-0 left-0 bg-white/20 transition-[width] duration-150"
          :style="{ width: `${percent}%` }"
        />
        <Download v-if="!exporting" class="relative size-4 shrink-0" :stroke-width="1.5" aria-hidden="true" />
        <span class="relative truncate">{{ exporting ? progress || 'Exporting…' : 'Export' }}</span>
      </button>
    </header>

    <template v-if="project">
      <div class="flex h-11 shrink-0 items-center gap-2 border-b border-line pr-2 pl-4">
        <div class="min-w-0 flex-1">
          <div class="truncate text-[12px] font-semibold">{{ name.trim() || project.name }}</div>
          <div class="truncate text-fg-secondary" :title="summary">{{ summary }}</div>
        </div>
        <IconButton label="Settings" :active="settingsOpen" @click="settingsOpen = !settingsOpen">
          <SlidersHorizontal class="size-4" :stroke-width="1.5" />
        </IconButton>
      </div>

      <nav v-if="!settingsOpen" class="flex h-10 shrink-0 items-center gap-0.5 border-b border-line px-3" aria-label="Sections">
        <button
          v-for="t in TABS"
          :key="t.id"
          type="button"
          class="flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 transition-colors focus-visible:outline-2 focus-visible:outline-brand"
          :class="tab === t.id ? 'bg-bg-secondary font-semibold text-fg' : 'font-medium text-fg-secondary hover:text-fg'"
          :aria-current="tab === t.id ? 'page' : undefined"
          @click="showTab(t.id)"
        >
          {{ t.label }}
          <span v-if="tabCount(t.id)" class="font-normal text-fg-tertiary">{{ tabCount(t.id) }}</span>
        </button>
      </nav>
    </template>

    <main class="min-h-0 flex-1 overflow-y-auto">
      <OnboardingView v-if="!project" :error="checkError" :checking="checking" />
      <SettingsView
        v-else-if="settingsOpen"
        v-model:name="name"
        v-model:selection="selectionOnly"
        v-model:bench="bench"
        :placeholder="project.name"
        @dump="dump"
      />
      <template v-else-if="tab === 'pages'">
        <SourceView
          v-if="source"
          :title="source.title"
          :file="source.file"
          :files="project.files"
          :issues="source.issues"
          :frames="source.frames"
          :preview="preview"
          :progress="previewing ? progress : status"
          @load="loadPreview"
          @navigate="(r) => project?.pages.some((p) => p.route === r) && (opened = r)"
          @back="opened = null"
          @focus="focus(source.frameId)"
          @issues="showTab('issues')"
        />
        <PagesView v-else :project="project" :thumbs="thumbs" @open="opened = $event" />
      </template>
      <SelectionSection v-else-if="tab === 'inspect'" :layer="layer" :count="count" @focus="focus" @check="check" />
      <IssuesSection v-else :issues="issues" :checking="checking" :error="checkError" @focus="focus" @check="check" />
    </main>

    <footer class="flex h-8 shrink-0 items-center gap-3 border-t border-line px-4 text-fg-secondary">
      <a :href="DOCS_URL" target="_blank" rel="noopener noreferrer" class="flex items-center gap-1.5 hover:text-fg">
        <BookOpen class="size-4" :stroke-width="1.5" aria-hidden="true" />
        Layer notation
      </a>
      <span
        class="-mr-3 ml-auto flex size-4 cursor-nwse-resize items-end justify-end text-fg-tertiary"
        title="Resize"
        aria-hidden="true"
        @pointerdown="startResize"
      >
        <svg viewBox="0 0 8 8" class="size-2" fill="none" stroke="currentColor" stroke-width="1"><path d="M7 1L1 7M7 4L4 7" /></svg>
      </span>
    </footer>
  </div>
</template>
