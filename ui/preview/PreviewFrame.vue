<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { PreviewPayload } from './compile.ts'
import { srcdoc } from './srcdoc.ts'

// The generated site, live, in an iframe of the chosen width scaled down to the panel.
// zoom: 1 fits the site to the panel (never above its real size); less shows more of the page.
const props = defineProps<{ payload: PreviewPayload; assets: Record<string, Uint8Array | string>; width: number; zoom: number }>()
const path = defineModel<string>('path', { required: true })
const emit = defineEmits<{ scale: [scale: number] }>()

const page = srcdoc()
const box = ref<HTMLElement>()
const frame = ref<HTMLIFrameElement>()
const size = ref({ width: 0, height: 0 })
const error = ref('')
let reported = path.value // the last route the site told us about

const post = (msg: Record<string, unknown>) => frame.value?.contentWindow?.postMessage({ fp: true, ...msg }, '*')

function onMessage(e: MessageEvent) {
  if (e.source !== frame.value?.contentWindow || !e.data?.fp) return
  if (e.data.type === 'ready') post({ type: 'load', payload: props.payload, assets: props.assets, path: path.value })
  if (e.data.type === 'route') path.value = reported = e.data.path
  if (e.data.type === 'error') error.value = e.data.message
}

watch(path, (p) => {
  if (p !== reported) post({ type: 'go', path: p })
})

const observer = new ResizeObserver(([entry]) => {
  size.value = { width: entry.contentRect.width, height: entry.contentRect.height }
})
onMounted(() => {
  window.addEventListener('message', onMessage)
  if (box.value) observer.observe(box.value)
})
onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage)
  observer.disconnect()
})

const scale = computed(() => Math.min(1, size.value.width / props.width || 1) * props.zoom)
watch(scale, (s) => emit('scale', s), { immediate: true })
// A narrower site (mobile) sits in the middle of the panel.
const left = computed(() => Math.max(0, (size.value.width - props.width * scale.value) / 2))
</script>

<template>
  <div ref="box" class="relative min-h-0 flex-1 overflow-hidden">
    <iframe
      ref="frame"
      :srcdoc="page"
      title="Site preview"
      class="absolute top-0 origin-top-left rounded-md border-0 bg-white shadow-lg"
      :style="{ left: `${left}px`, width: `${width}px`, height: `${size.height / scale}px`, transform: `scale(${scale})` }"
    />
    <p v-if="error" class="absolute inset-x-0 bottom-0 bg-surface px-3 py-2 text-danger" role="alert">{{ error }}</p>
  </div>
</template>
