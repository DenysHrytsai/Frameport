<!-- Code tab: the files of the export as a tree, the open one with line numbers and colours.
     On a small screen the tree is behind a button; on a large one the menu's height is left free, so
     the page never scrolls the panel under the menu. -->
<script setup lang="ts">
import { Check, ChevronDown, Copy, Folder } from 'lucide-vue-next'

const props = defineProps<{ texts: Record<string, string>; total: number }>()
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
        out.push({ text: m[0], cls: m[1] ? 'text-ice-300' : m[2] ? 'text-violet-200' : 'text-zinc-400' })
        last = m.index + m[0].length
      }
      if (last < line.length) out.push({ text: line.slice(last) })
      return out
    }),
)

const tree = ref(false)
const code = useTemplateRef<HTMLElement>('code')
function show(path: string) {
  open.value = path
  tree.value = false
  code.value?.scrollTo(0, 0)
}

const copied = ref(false)
async function copy() {
  await navigator.clipboard.writeText(props.texts[open.value] ?? '')
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] lg:h-[calc(100dvh-96px)] lg:min-h-[420px] lg:grid-cols-[320px_minmax(0,1fr)]">
    <div class="flex min-h-0 flex-col bg-zinc-100 px-5 py-4 lg:pt-8 lg:pr-5 lg:pl-7">
      <button
        type="button"
        class="flex h-12 w-full items-center justify-between rounded-full bg-white pr-4 pl-5 text-base font-medium text-zinc-950 lg:hidden"
        :aria-expanded="tree"
        aria-controls="files"
        @click="tree = !tree"
      >
        {{ count(total, 'file') }}
        <ChevronDown class="size-5 transition-transform duration-200" :class="{ 'rotate-180': tree }" aria-hidden="true" />
      </button>
      <h2 class="px-3 pb-4 text-base font-medium text-zinc-950 max-lg:hidden">{{ count(total, 'file') }}</h2>
      <nav id="files" class="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] max-lg:mt-3 max-lg:max-h-[60dvh]" :class="{ 'max-lg:hidden': !tree }" aria-label="Files">
        <template v-for="row in rows" :key="row.path">
          <p v-if="row.dir" class="flex items-center gap-2 py-2 pr-3 text-base text-ink-muted" :style="{ paddingLeft: `${12 + row.depth * 16}px` }">
            <Folder class="size-4 shrink-0" aria-hidden="true" />
            <span class="truncate">{{ row.name }}</span>
          </p>
          <button
            v-else
            type="button"
            class="block w-full truncate rounded-full py-2 pr-3 text-left text-base text-zinc-950 focus-visible:-outline-offset-2"
            :class="row.path === open ? 'bg-ice-300 font-medium' : 'hover:bg-zinc-200'"
            :style="{ paddingLeft: `${12 + row.depth * 16}px` }"
            :aria-current="row.path === open || undefined"
            @click="show(row.path)"
          >
            {{ row.name }}
          </button>
        </template>
      </nav>
    </div>
    <section class="flex min-h-0 min-w-0 flex-col bg-zinc-950 text-white" :aria-label="open">
      <div class="flex items-center justify-between gap-4 px-5 pt-5 pb-3 lg:px-8 lg:pt-6">
        <h2 class="min-w-0 text-base font-medium wrap-anywhere">{{ open }}</h2>
        <button type="button" class="flex h-11 shrink-0 items-center gap-2 rounded-full bg-white/10 pr-5 pl-4 text-base font-medium hover:bg-ice-300 hover:text-zinc-950" @click="copy">
          <component :is="copied ? Check : Copy" class="size-[18px]" aria-hidden="true" />
          {{ copied ? 'Copied' : 'Copy' }}
        </button>
      </div>
      <pre ref="code" tabindex="0" class="min-h-0 flex-1 overflow-auto px-5 pb-8 font-mono text-[15px] leading-[26px] [scrollbar-width:none] max-lg:max-h-[75dvh] lg:px-8"><code class="block w-max"><span v-for="(line, i) in lines" :key="i" class="block"><span class="mr-6 inline-block w-8 text-right text-zinc-500 select-none">{{ i + 1 }}</span><span v-for="(t, j) in line" :key="j" :class="t.cls">{{ t.text }}</span></span></code></pre>
    </section>
  </div>
</template>
