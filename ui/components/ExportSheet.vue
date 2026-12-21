<script setup lang="ts">
import { ChevronRight, CircleCheck, CloudUpload, Download, Gauge, Layers, Package, Target, TriangleAlert, X } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import IconButton from './IconButton.vue'
import UiBadge from './UiBadge.vue'
import UiButton from './UiButton.vue'
import UiToggle from './UiToggle.vue'

// Export options over the panel, and the export's progress.
defineProps<{
  placeholder: string
  exporting: boolean
  progress: string
  percent: number | null
  status: string
  failed: boolean
  mapped: number
  account: string | null // "Signed in with GitHub"
}>()
defineEmits<{ export: []; close: []; components: [] }>()
const name = defineModel<string>('name', { required: true })
const selection = defineModel<boolean>('selection', { required: true })
const bench = defineModel<boolean>('bench', { required: true })
const save = defineModel<boolean>('save', { required: true })

// A native modal: Esc (cancel), focus trap and the scrim come with it. Closing is unmounting.
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog
    ref="dialog"
    class="m-0 mt-auto max-h-full w-full max-w-none border-0 bg-transparent p-0 text-fg backdrop:bg-black/55"
    aria-labelledby="export-title"
    @cancel.prevent="$emit('close')"
    @click.self="$emit('close')"
  >
    <div class="flex flex-col gap-4 rounded-t-2xl border border-b-0 border-line bg-surface px-5 pt-4 pb-5">
      <span class="mx-auto h-1 w-9 rounded-sm bg-line-strong" aria-hidden="true" />
      <div class="flex items-center">
        <h2 id="export-title" class="flex-1 text-h4 font-semibold">Export</h2>
        <IconButton label="Close" @click="$emit('close')"><X class="text-fg-tertiary" /></IconButton>
      </div>

      <label class="flex flex-col gap-1.5">
        <span class="text-small font-medium text-fg-secondary">Project name</span>
        <input
          autofocus
          v-model="name"
          :placeholder="placeholder"
          spellcheck="false"
          class="h-[34px] rounded-lg border border-line bg-inset px-2.5 text-fg outline-none placeholder:text-fg-tertiary focus:border-focus focus:ring-[0.5px] focus:ring-focus"
        />
        <span class="text-small text-fg-tertiary">Also the name of the zip file.</span>
      </label>

      <div class="divide-y divide-line rounded-[10px] border border-line bg-surface px-3.5">
        <div class="flex items-center gap-2.5 py-3">
          <Target class="size-4 shrink-0 text-fg-secondary" aria-hidden="true" />
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="font-medium">Only the selected frames</span>
            <span class="text-small text-fg-tertiary">Select frames on the canvas first.</span>
          </span>
          <UiToggle v-model="selection" label="Only the selected frames" />
        </div>
        <div class="flex items-center gap-2.5 py-3">
          <Gauge class="size-4 shrink-0 text-fg-secondary" aria-hidden="true" />
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="font-medium">Bench report</span>
            <span class="text-small text-fg-tertiary">Adds bench/ with screenshots to compare with Figma.</span>
          </span>
          <UiToggle v-model="bench" label="Bench report" />
        </div>
        <div class="flex items-center gap-2.5 py-3">
          <CloudUpload class="size-4 shrink-0 text-fg-secondary" aria-hidden="true" />
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="font-medium">Save to My projects</span>
            <span class="text-small text-fg-tertiary">{{
              save ? `${account} · opens on the website` : 'Off: the zip stays on this computer only.'
            }}</span>
          </span>
          <UiToggle v-model="save" label="Save to My projects" />
        </div>
      </div>

      <button
        type="button"
        class="flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-line bg-surface py-3 pr-2.5 pl-3.5 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
        @click="$emit('components')"
      >
        <Layers class="size-4 shrink-0 text-fg-secondary" aria-hidden="true" />
        <span class="flex-1 font-medium">Your components</span>
        <UiBadge>{{ mapped ? `${mapped} mapped` : 'none' }}</UiBadge>
        <ChevronRight class="size-4 shrink-0 text-fg-tertiary" aria-hidden="true" />
      </button>

      <div class="flex flex-col gap-2">
        <UiButton size="site" :disabled="exporting" class="relative w-full disabled:opacity-100" @click="$emit('export')">
          <component :is="exporting ? Package : Download" aria-hidden="true" />
          <span class="truncate">{{ exporting ? progress || 'Exporting…' : 'Export code' }}</span>
        </UiButton>
        <span v-if="exporting" class="h-1 overflow-hidden rounded-sm bg-hover">
          <span class="block h-full rounded-sm bg-brand transition-[width] duration-150" :style="{ width: `${percent ?? 0}%` }" />
        </span>
        <p v-else-if="status" class="flex items-center gap-2 text-small text-fg-secondary">
          <component :is="failed ? TriangleAlert : CircleCheck" class="size-4 shrink-0" :class="failed ? 'text-danger' : 'text-success'" aria-hidden="true" />
          {{ status }}
        </p>
      </div>
    </div>
  </dialog>
</template>
