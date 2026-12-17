<script setup lang="ts">
import { Check, Copy } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import IconButton from './IconButton.vue'

// Files as tabs, the open one with line numbers and tags, attributes and strings in colour.
const props = defineProps<{ files: { name: string; path?: string; code: string }[] }>()

const current = ref(0)
watch(
  () => props.files.map((f) => f.path ?? f.name).join(),
  () => {
    current.value = 0
  },
)
const code = computed(() => props.files[current.value]?.code ?? '')

// Text nodes, no v-html.
const TOKEN = /(<\/?[A-Za-z][\w-]*|\/?>)|([:@#]?[\w.-]+)(?==)|("[^"]*"|'[^']*')/g
const lines = computed(() =>
  code.value.split('\n').map((line) => {
    const out: { text: string; cls?: string }[] = []
    let last = 0
    for (const m of line.matchAll(TOKEN)) {
      if (m.index > last) out.push({ text: line.slice(last, m.index) })
      out.push({ text: m[0], cls: m[1] ? 'text-code-tag' : m[2] ? 'text-code-attr' : 'text-code-string' })
      last = m.index + m[0].length
    }
    if (last < line.length) out.push({ text: line.slice(last) })
    return out
  }),
)
const digits = computed(() => String(lines.value.length).length)

// More files than fit: the tab strip scrolls sideways (wheel, trackpad, keyboard), without a scrollbar.
function sideways(e: WheelEvent) {
  const strip = e.currentTarget as HTMLElement
  if (e.deltaX || strip.scrollWidth <= strip.clientWidth) return
  strip.scrollLeft += e.deltaY
  e.preventDefault()
}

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
  <div class="overflow-hidden rounded-[10px] border border-line bg-surface">
    <div class="flex items-center border-b border-line pr-1.5 pl-1">
      <div class="flex min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" @wheel="sideways">
        <button
          v-for="(f, i) in files"
          :key="f.path ?? f.name"
          type="button"
          role="tab"
          :aria-selected="i === current"
          :title="f.path"
          class="-mb-px shrink-0 cursor-pointer border-b-2 px-2.5 pt-2.5 pb-2 text-small font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          :class="i === current ? 'border-brand text-fg' : 'border-transparent text-fg-tertiary hover:text-fg-secondary'"
          @click="current = i"
        >
          {{ f.name }}
        </button>
      </div>
      <IconButton :label="copied ? 'Copied' : 'Copy code'" @click="copy">
        <component :is="copied ? Check : Copy" class="text-fg-tertiary" />
      </IconButton>
    </div>
    <pre class="overflow-x-auto bg-inset px-3 pt-2.5 pb-3 font-mono text-small leading-[18px]"><span
      v-for="(line, n) in lines"
      :key="n"
      class="flex gap-3"
    ><span class="shrink-0 text-right text-code-muted select-none" :style="{ width: `${digits}ch` }">{{ n + 1 }}</span><span><span v-for="(p, i) in line" :key="i" :class="p.cls">{{ p.text }}</span></span></span></pre>
  </div>
</template>
