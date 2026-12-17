<script setup lang="ts">
import { BookOpen, Lock, Play } from 'lucide-vue-next'
import FrameportMark from './FrameportMark.vue'
import UiButton from './UiButton.vue'

defineProps<{ error: string; checking: boolean; docs: string }>()
defineEmits<{ check: [] }>()

const STEPS = [
  ['Draw each page as a top-level frame', 'Mobile, tablet and desktop frames with the same name become one responsive page.'],
  ['Wire the prototype', 'Navigate, overlays, hover variants and timers carry over.'],
  ['Export', 'A ready project: npm install, npm run dev.'],
]
</script>

<!-- Shown while the page has nothing to export. -->
<template>
  <section class="flex flex-col gap-5 px-7 pt-9 pb-7">
    <FrameportMark class="size-12" />
    <h1 class="text-h3 font-semibold">Turn this Figma page into a Nuxt project</h1>
    <p class="text-fg-secondary">
      Frameport reads the frames on this page and writes a Nuxt 4 + TypeScript + Tailwind v4 site: pages, components, prototype links, hover
      states and overlays.
    </p>
    <ol class="divide-y divide-line rounded-[10px] border border-line bg-surface px-3.5 py-1.5">
      <li v-for="([title, text], i) in STEPS" :key="title" class="flex gap-3 py-2.5">
        <span class="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-brand-soft text-caption font-medium text-fg-brand">{{ i + 1 }}</span>
        <span class="flex flex-col gap-0.5">
          <span class="font-medium">{{ title }}</span>
          <span class="text-small text-fg-tertiary">{{ text }}</span>
        </span>
      </li>
    </ol>
    <div class="flex flex-col gap-2">
      <UiButton size="site" class="w-full" :disabled="checking" @click="$emit('check')">
        <Play aria-hidden="true" />
        {{ checking ? 'Checking the page…' : 'Check this page' }}
      </UiButton>
      <UiButton variant="ghost" size="site" class="w-full" :href="docs">
        <BookOpen aria-hidden="true" />
        Layer notation for fields
      </UiButton>
    </div>
    <p v-if="error && !checking" class="text-small text-fg-secondary">{{ error }}</p>
    <p class="flex gap-2 text-small text-fg-tertiary">
      <Lock class="size-4 shrink-0" aria-hidden="true" />
      Your design stays on this computer: the export is a zip file, nothing is uploaded.
    </p>
  </section>
</template>
