<script setup lang="ts">
import { ref } from 'vue'
import { download, onMessage, send, zip } from './plugin.ts'

const busy = ref(false)
const status = ref('')

function run(type: 'export' | 'dump', label: string) {
  busy.value = true
  status.value = label
  send({ type })
}

onMessage(async (msg) => {
  if (msg.type === 'progress') {
    status.value = msg.message
    return
  }
  try {
    if (msg.type === 'files') {
      status.value = 'Zipping…'
      download(await zip(msg.files), `${msg.name}.zip`)
      status.value = msg.warnings ? `Done with ${msg.warnings} warning(s), see FRAMEPORT_WARNINGS.md.` : 'Done.'
    } else if (msg.type === 'dump') {
      download(new Blob([msg.json], { type: 'application/json' }), 'frameport-dump.json')
      status.value = `Dump saved (${Math.round(msg.json.length / 1024)} KB).`
    } else if (msg.type === 'error') {
      status.value = `Error: ${msg.message}`
    }
  } catch (e) {
    status.value = `Error: ${e instanceof Error ? e.message : String(e)}`
  } finally {
    busy.value = false
  }
})
</script>

<template>
  <main class="flex flex-col gap-2 p-4">
    <button
      type="button"
      class="w-full cursor-pointer rounded-md bg-brand px-3 py-2 font-semibold text-on-brand hover:bg-brand-hover disabled:cursor-default disabled:opacity-50"
      :disabled="busy"
      @click="run('export', 'Exporting…')"
    >
      Export
    </button>
    <button
      type="button"
      class="w-full cursor-pointer rounded-md border border-line px-3 py-2 font-semibold hover:bg-bg-hover disabled:cursor-default disabled:opacity-50"
      :disabled="busy"
      @click="run('dump', 'Dumping…')"
    >
      Dump selection (debug)
    </button>
    <p class="mt-1 min-h-[1.4em] text-fg-secondary" role="status">{{ status }}</p>
  </main>
</template>
