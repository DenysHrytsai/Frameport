<!-- Preview tab: the saved export running live (the plugin's own preview) as a selected frame on the
     canvas, with its width under it. Below, the pages, the overlays and the commands to run it. -->
<script setup lang="ts">
import { ArrowUpRight, Check, Copy } from 'lucide-vue-next'
import { compileProject } from '#preview/compile'
import PreviewFrame from '#preview/PreviewFrame.vue'

const props = defineProps<{
  files: { texts: Record<string, string>; assets: Record<string, Uint8Array> } | null
  meta: VersionMeta
  newTab: string
}>()

const path = defineModel<string>('path', { required: true })
const width = defineModel<number>('width', { required: true })
const WIDTHS = [390, 768, 1440]
const COMMANDS = ['npm install', 'npm run dev']
const payload = computed(() => (props.files ? compileProject(props.files.texts) : null))
const options = computed(() => {
  const pages = props.meta.pages.map((p) => ({ value: p.route, label: p.name }))
  // A link in the site can lead to an address that isn't a page of the design.
  return pages.some((p) => p.value === path.value) ? pages : [{ value: path.value, label: path.value }, ...pages]
})

const canvas = useTemplateRef<HTMLElement>('canvas')
function open(route: string) {
  path.value = route
  canvas.value?.scrollIntoView()
}

const copied = ref(false)
async function copyCommands() {
  await navigator.clipboard.writeText(COMMANDS.join('\n'))
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <div>
    <section ref="canvas" class="flex scroll-mt-[88px] flex-col bg-zinc-100 px-5 pt-5 pb-6 lg:px-10" aria-label="Preview">
      <div class="flex items-center justify-between gap-4">
        <UiSelect v-model="path" label="Page" :options="options" class="min-w-0 bg-white" />
        <a :href="newTab" target="_blank" class="flex h-12 shrink-0 items-center gap-1.5 text-base font-medium text-zinc-950 underline-offset-4 hover:underline">
          Open in new tab
          <ArrowUpRight class="size-5" aria-hidden="true" />
        </a>
      </div>

      <div class="frame relative mx-auto mt-5 flex h-[76dvh] min-h-[420px] w-full max-sm:h-[64dvh] bg-white" :style="{ maxWidth: `${width}px` }">
        <PreviewFrame v-if="payload && files" v-model:path="path" :payload="payload" :assets="files.assets" :width="width" :zoom="1" />
        <p v-else class="m-auto text-base text-ink-muted" role="status">Unpacking the export…</p>
        <SelectionFrame class="-inset-0.5 text-zinc-950" />
      </div>

      <div class="mx-auto mt-6 flex gap-1 rounded-full bg-zinc-950 p-1" role="group" aria-label="Screen width">
        <button
          v-for="w in WIDTHS"
          :key="w"
          type="button"
          class="h-11 rounded-full px-5 text-base font-medium tabular-nums"
          :class="width === w ? 'bg-ice-300 text-zinc-950' : 'text-white hover:bg-white/15'"
          :aria-pressed="width === w"
          :aria-label="`${w} pixels wide`"
          @click="width = w"
        >
          {{ w }}
        </button>
      </div>
    </section>

    <div class="grid lg:grid-cols-2">
      <div class="flex flex-col gap-14 px-5 pt-12 pb-16 lg:px-10 lg:pt-16 lg:pb-24">
        <nav aria-labelledby="pages">
          <h2 id="pages" class="heading">{{ count(meta.pages.length, 'page') }}</h2>
          <ul class="mt-6 border-b-2 border-zinc-950">
            <li v-for="p in meta.pages" :key="p.route" class="border-t border-line first:border-t-2 first:border-zinc-950">
              <button
                type="button"
                class="flex w-full items-baseline justify-between gap-4 px-3 py-3.5 text-left"
                :class="p.route === path ? 'bg-ice-300' : 'hover:bg-zinc-100'"
                :aria-current="p.route === path ? 'page' : undefined"
                @click="open(p.route)"
              >
                <span class="min-w-0 text-xl tracking-[-0.02em] wrap-anywhere text-zinc-950">{{ p.name }}</span>
                <span class="max-w-[50%] text-right text-base wrap-anywhere" :class="p.route === path ? 'text-zinc-950' : 'text-ink-muted'">{{ p.route }}</span>
              </button>
            </li>
          </ul>
        </nav>
        <section v-if="meta.overlays.length" aria-labelledby="overlays">
          <h2 id="overlays" class="heading">{{ count(meta.overlays.length, 'overlay') }}</h2>
          <ul class="mt-6 border-b-2 border-zinc-950">
            <li v-for="o in meta.overlays" :key="o" class="border-t border-line px-3 py-3.5 text-xl tracking-[-0.02em] wrap-anywhere text-zinc-950 first:border-t-2 first:border-zinc-950">{{ o }}</li>
          </ul>
        </section>
      </div>

      <section class="bg-zinc-950 px-5 py-12 text-ice-300 lg:px-10 lg:py-16" aria-label="Run it on your computer">
        <div class="flex flex-col items-start gap-8 lg:sticky lg:top-[108px]">
          <p class="max-w-[420px] text-base font-medium">Unzip the project, open a terminal in its folder and run:</p>
          <p class="text-[clamp(38px,5vw,84px)] leading-none font-medium tracking-[-0.05em]">
            <span v-for="c in COMMANDS" :key="c" class="block">{{ c }}</span>
          </p>
          <button type="button" class="flex h-[52px] items-center gap-2 rounded-full bg-ice-300 pr-6 pl-5 text-lg font-medium text-zinc-950 hover:bg-white" @click="copyCommands">
            <component :is="copied ? Check : Copy" class="size-5" aria-hidden="true" />
            {{ copied ? 'Copied' : 'Copy commands' }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.heading {
  font-size: clamp(32px, 2.8vw, 42px);
  font-weight: 500;
  line-height: 1.05;
  letter-spacing: -0.045em;
  color: var(--color-zinc-950);
}

/* The selection is the frame's edge here, not the plugin's rounded card. */
.frame :deep(iframe) {
  border-radius: 0;
  box-shadow: none;
}

@media (prefers-reduced-motion: no-preference) {
  .frame {
    transition: max-width 0.4s var(--ease-out-soft);
  }
}
</style>
