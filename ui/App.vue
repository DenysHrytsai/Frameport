<script setup lang="ts">
import { BookOpen } from 'lucide-vue-next'
import { ref } from 'vue'
import type { Issue } from '../src/core/lint.ts'
import type { SelectedLayer, Summary } from '../src/core/messages.ts'
import ExportBlock from './components/ExportBlock.vue'
import FrameportLogo from './components/FrameportLogo.vue'
import IssuesSection from './components/IssuesSection.vue'
import SelectionSection from './components/SelectionSection.vue'
import { download, onMessage, send, zip } from './plugin.ts'

const DOCS_URL = 'https://github.com/DenysHrytsai/Frameport/blob/main/docs/notation.md'

const exporting = ref(false)
const progress = ref('')
const status = ref('')
const checking = ref(true)
const checkError = ref('')
const summary = ref<Summary | null>(null)
const issues = ref<Issue[]>([])
const layer = ref<SelectedLayer | null>(null)
const count = ref(0)
// Developer option: Figma screenshots of the frames in the zip, for scripts/bench.ts.
const bench = ref(false)

function exportProject() {
  exporting.value = true
  status.value = ''
  progress.value = 'Reading the design…'
  send({ type: 'export', bench: bench.value })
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
      summary.value = msg.summary
      checkError.value = msg.error ?? ''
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
      checking.value = false
      status.value = msg.message
  }
})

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
</script>

<template>
  <div class="flex h-screen flex-col">
    <header class="flex h-10 shrink-0 items-center gap-2 px-4">
      <FrameportLogo class="size-4" />
      <span class="font-semibold">Frameport</span>
    </header>

    <ExportBlock :busy="exporting" :progress="progress" :status="status" :summary="summary" :issues="issues.length" @export="exportProject" />

    <main class="min-h-0 flex-1 overflow-y-auto">
      <SelectionSection :layer="layer" :count="count" @focus="focus" @check="check" />
      <IssuesSection :issues="issues" :checking="checking" :error="checkError" @focus="focus" @check="check" />
    </main>

    <footer class="flex h-8 shrink-0 items-center gap-3 border-t border-line px-4 text-fg-secondary">
      <a :href="DOCS_URL" target="_blank" rel="noopener noreferrer" class="flex items-center gap-1.5 hover:text-fg">
        <BookOpen class="size-3.5" :stroke-width="1.5" aria-hidden="true" />
        Layer notation
      </a>
      <label class="ml-auto flex cursor-pointer items-center gap-1 hover:text-fg" title="Add Figma screenshots of the frames to the zip, for comparing with the site">
        <input v-model="bench" type="checkbox" class="accent-brand" />
        Bench
      </label>
      <button type="button" class="cursor-pointer hover:text-fg" @click="dump">Dump selection</button>
      <span
        class="-mr-3 flex size-4 cursor-nwse-resize items-end justify-end text-fg-tertiary"
        title="Resize"
        aria-hidden="true"
        @pointerdown="startResize"
      >
        <svg viewBox="0 0 8 8" class="size-2" fill="none" stroke="currentColor" stroke-width="1"><path d="M7 1L1 7M7 4L4 7" /></svg>
      </span>
    </footer>
  </div>
</template>
