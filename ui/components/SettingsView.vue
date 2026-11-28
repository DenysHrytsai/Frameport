<script setup lang="ts">
import { Download } from 'lucide-vue-next'

defineProps<{ placeholder: string }>()
defineEmits<{ dump: [] }>()
const name = defineModel<string>('name', { required: true })
const selection = defineModel<boolean>('selection', { required: true })
const bench = defineModel<boolean>('bench', { required: true })
</script>

<template>
  <section class="pb-3">
    <h2 class="px-4 pt-3 pb-2 font-semibold">Project</h2>
    <label class="block px-4">
      <span class="text-fg-secondary">Name</span>
      <input
        v-model="name"
        :placeholder="placeholder"
        class="mt-1 block h-7 w-full rounded-[5px] bg-bg-secondary px-2 text-fg outline-none placeholder:text-fg-tertiary focus:outline-1 focus:outline-brand"
      />
      <span class="mt-1 block text-[10px] text-fg-tertiary">Used for package.json and the zip file name.</span>
    </label>

    <h2 class="px-4 pt-4 pb-2 font-semibold">Export</h2>
    <label class="flex cursor-pointer gap-2 px-4 pb-2.5">
      <input v-model="selection" type="checkbox" class="mt-px size-3.5 shrink-0 accent-brand" />
      <span>
        <span class="block font-medium">Only the selected frames</span>
        <span class="block text-fg-secondary">Export the frames selected on the canvas instead of the whole page.</span>
      </span>
    </label>
    <label class="flex cursor-pointer gap-2 px-4 pb-2.5">
      <input v-model="bench" type="checkbox" class="mt-px size-3.5 shrink-0 accent-brand" />
      <span>
        <span class="block font-medium">Bench screenshots</span>
        <span class="block text-fg-secondary">Add Figma screenshots of the frames to the zip, to compare them with the site.</span>
      </span>
    </label>

    <h2 class="px-4 pt-2 pb-2 font-semibold">Developer</h2>
    <div class="flex items-center gap-2.5 px-4">
      <button
        type="button"
        class="flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-[5px] border border-line px-2 font-medium hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-brand"
        @click="$emit('dump')"
      >
        <Download class="size-4" :stroke-width="1.5" aria-hidden="true" />
        Dump selection
      </button>
      <span class="text-fg-secondary">Saves the raw layer data as JSON for a bug report.</span>
    </div>
  </section>
</template>
