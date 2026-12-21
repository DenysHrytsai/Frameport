<!-- Preview tab: the saved export running live (the plugin's own preview), a page picker and widths,
     with the pages, overlays and the commands to run it beside. -->
<script setup lang="ts">
import { ChevronDown, Copy, ExternalLink, File, Layers, Monitor, Smartphone, Tablet } from 'lucide-vue-next'
import { compileProject } from '#preview/compile'
import PreviewFrame from '#preview/PreviewFrame.vue'

const props = defineProps<{
  files: { texts: Record<string, string>; assets: Record<string, Uint8Array> } | null
  meta: VersionMeta
  newTab: string
}>()

const path = defineModel<string>('path', { required: true })
const width = defineModel<number>('width', { required: true })
const WIDTHS = [
  { px: 390, icon: Smartphone },
  { px: 768, icon: Tablet },
  { px: 1440, icon: Monitor },
]
const payload = computed(() => (props.files ? compileProject(props.files.texts) : null))
const page = computed(() => props.meta.pages.find((p) => p.route === path.value))
const copied = ref(false)

async function copyCommands() {
  await navigator.clipboard.writeText('npm install\nnpm run dev')
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <div class="grid grid-cols-[1fr_376px] items-start gap-6">
    <section class="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 shadow-card" aria-label="Preview">
      <div class="flex items-center justify-between">
        <label class="relative flex items-center gap-2 rounded-full border border-line py-2 pr-9 pl-3.5">
          <span class="font-mono text-[13px] font-medium text-ink-subtle">{{ path }}</span>
          <select v-model="path" aria-label="Page" class="absolute inset-0 cursor-pointer opacity-0">
            <option v-for="p in meta.pages" :key="p.route" :value="p.route">{{ p.name }}</option>
          </select>
          <span class="text-sm font-medium text-ice-950">{{ page?.name ?? 'Page' }}</span>
          <ChevronDown class="pointer-events-none absolute right-3.5 size-3.5 text-ink-muted" aria-hidden="true" />
        </label>
        <div class="flex gap-0.5 rounded-full border border-line p-[3px]" role="radiogroup" aria-label="Screen width">
          <button
            v-for="w in WIDTHS"
            :key="w.px"
            type="button"
            role="radio"
            :aria-checked="width === w.px"
            class="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs font-medium"
            :class="width === w.px ? 'bg-surface text-ice-800 shadow-card' : 'text-ink-subtle hover:text-ice-950'"
            @click="width = w.px"
          >
            <component :is="w.icon" class="size-3.5" aria-hidden="true" />
            {{ w.px }}
          </button>
        </div>
        <a :href="newTab" target="_blank" class="flex items-center gap-1.5 px-1 py-2 text-sm font-medium text-ice-800 hover:text-ice-950">
          <ExternalLink class="size-3.5" aria-hidden="true" />
          Open in new tab
        </a>
      </div>
      <div class="flex h-[600px] overflow-hidden rounded-[18px] bg-ice-100">
        <PreviewFrame v-if="payload && files" v-model:path="path" :payload="payload" :assets="files.assets" :width="width" :zoom="1" />
        <p v-else class="m-auto text-sm text-ink-muted">Unpacking the export…</p>
      </div>
    </section>

    <div class="flex flex-col gap-4">
      <nav class="flex flex-col gap-1 rounded-3xl border border-line bg-surface px-3.5 py-[18px]" aria-label="Pages">
        <p class="px-2 pb-2 font-mono text-[11px] font-medium tracking-[0.08em] text-ink-subtle">PAGES</p>
        <button
          v-for="p in meta.pages"
          :key="p.route"
          type="button"
          class="flex items-center gap-2.5 rounded-[14px] p-2.5 text-left text-sm font-medium"
          :class="p.route === path ? 'bg-ice-100 text-ice-800' : 'text-ice-950 hover:bg-ice-50'"
          @click="path = p.route"
        >
          <File class="size-4" aria-hidden="true" />
          <span class="flex-1">{{ p.name }}</span>
          <span class="font-mono text-xs font-normal" :class="p.route === path ? '' : 'text-ink-subtle'">{{ p.route }}</span>
        </button>
      </nav>
      <section v-if="meta.overlays.length" class="flex flex-col gap-1 rounded-3xl border border-line bg-surface px-3.5 py-[18px]" aria-label="Overlays">
        <p class="px-2 pb-2 font-mono text-[11px] font-medium tracking-[0.08em] text-ink-subtle">OVERLAYS</p>
        <p v-for="o in meta.overlays" :key="o" class="flex items-center gap-2.5 p-2.5 text-sm font-medium text-ice-950">
          <Layers class="size-4" aria-hidden="true" />
          {{ o }}
        </p>
      </section>
      <section class="flex flex-col gap-2 rounded-3xl bg-ice-950 px-[22px] py-[18px] font-mono text-sm" aria-label="Run locally">
        <div class="flex items-center justify-between">
          <p class="text-[11px] font-medium tracking-[0.08em] text-ice-300">RUN LOCALLY</p>
          <button type="button" :aria-label="copied ? 'Copied' : 'Copy the commands'" class="text-ice-300 hover:text-ice-50" @click="copyCommands">
            <Copy class="size-3.5" />
          </button>
        </div>
        <p><span class="mr-2.5 text-ice-500">$</span><span class="text-ice-50">npm install</span></p>
        <p><span class="mr-2.5 text-ice-500">$</span><span class="text-ice-50">npm run dev</span></p>
      </section>
    </div>
  </div>
</template>
