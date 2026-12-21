<!-- Code tab: the files of the export as a tree, the open one with line numbers and colours. -->
<script setup lang="ts">
import { Check, Copy, File, Folder } from 'lucide-vue-next'

const props = defineProps<{ texts: Record<string, string>; count: number }>()
const open = ref(Object.keys(props.texts).find((p) => p === 'app/pages/index.vue') ?? Object.keys(props.texts)[0] ?? '')

// Folders first, then files, each level sorted; one row per folder and file, indented by depth.
const rows = computed(() => {
  const paths = Object.keys(props.texts).sort((a, b) => {
    const pa = a.split('/')
    const pb = b.split('/')
    for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
      if (pa[i] === pb[i]) continue
      const aDir = i < pa.length - 1
      const bDir = i < pb.length - 1
      if (aDir !== bDir) return aDir ? -1 : 1
      return pa[i]!.localeCompare(pb[i]!)
    }
    return pa.length - pb.length
  })
  const out: { path: string; name: string; depth: number; dir: boolean }[] = []
  const seen = new Set<string>()
  for (const path of paths) {
    const parts = path.split('/')
    parts.forEach((name, depth) => {
      const at = parts.slice(0, depth + 1).join('/')
      if (seen.has(at)) return
      seen.add(at)
      out.push({ path: at, name, depth, dir: depth < parts.length - 1 })
    })
  }
  return out
})

// Tags, attributes and strings in colour; text nodes, no v-html.
const TOKEN = /(<\/?[A-Za-z][\w-]*|\/?>)|([:@#]?[\w.-]+)(?==)|("[^"]*"|'[^']*')/g
const lines = computed(() =>
  (props.texts[open.value] ?? '')
    .replace(/\n$/, '')
    .split('\n')
    .map((line) => {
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

const copied = ref(false)
async function copy() {
  await navigator.clipboard.writeText(props.texts[open.value] ?? '')
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <div class="grid h-[680px] grid-cols-[280px_1fr] overflow-hidden rounded-card border border-line bg-surface shadow-card">
    <nav class="overflow-y-auto border-r border-line p-3" aria-label="Files">
      <p class="px-2 pt-1 pb-2.5 font-mono text-[11px] font-medium tracking-[0.08em] text-ink-subtle">FILES · {{ count }}</p>
      <template v-for="row in rows" :key="row.path">
        <p v-if="row.dir" class="flex items-center gap-2 py-1.5 pr-2 text-[13px] text-ice-950" :style="{ paddingLeft: `${8 + row.depth * 14}px` }">
          <Folder class="size-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
          {{ row.name }}
        </p>
        <button
          v-else
          type="button"
          class="flex w-full items-center gap-2 rounded-[10px] border py-1.5 pr-2 text-left font-mono text-[13px]"
          :class="row.path === open ? 'border-line text-ice-800' : 'border-transparent text-ink-muted hover:bg-ice-50'"
          :style="{ paddingLeft: `${8 + row.depth * 14}px` }"
          @click="open = row.path"
        >
          <File class="size-3.5 shrink-0" aria-hidden="true" />
          <span class="truncate">{{ row.name }}</span>
        </button>
      </template>
    </nav>
    <section class="flex min-w-0 flex-col" :aria-label="open">
      <div class="flex items-center justify-between border-b border-line px-4 py-3">
        <p class="font-mono text-xs text-ice-950">{{ open }}</p>
        <button type="button" class="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ice-800 hover:bg-ice-50" @click="copy">
          <component :is="copied ? Check : Copy" class="size-3.5" aria-hidden="true" />
          {{ copied ? 'Copied' : 'Copy' }}
        </button>
      </div>
      <pre class="flex-1 overflow-auto px-5 py-4 font-mono text-[13px] leading-[22px] text-ice-950"><code><span v-for="(line, i) in lines" :key="i" class="block"><span class="mr-5 inline-block w-6 text-right text-ink-subtle select-none">{{ i + 1 }}</span><span v-for="(t, j) in line" :key="j" :class="t.cls">{{ t.text }}</span></span></code></pre>
    </section>
  </div>
</template>
