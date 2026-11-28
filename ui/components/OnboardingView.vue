<script setup lang="ts">
import FrameportLogo from './FrameportLogo.vue'

defineProps<{ error: string; checking: boolean }>()

const GUIDE_URL = 'https://github.com/DenysHrytsai/Frameport/blob/main/docs/preparing-designs.md'
const STEPS = [
  ['Put each page in a top-level frame', 'Home, Catalog, About. The name becomes the route.'],
  ['Add other widths with the same name', 'Catalog Mobile and Catalog Tablet merge into one responsive page.'],
  ['Connect buttons in Prototype', 'Navigate to becomes a link, Open overlay becomes a menu or modal.'],
]
</script>

<!-- Shown while the page has nothing to export. -->
<template>
  <section class="px-8 py-12">
    <FrameportLogo class="size-8 text-brand" />
    <h1 class="mt-4 text-[12px] font-semibold">Turn this page into a Nuxt project</h1>
    <p class="mt-1 text-fg-secondary">
      Frameport exports every top-level frame on this Figma page as a route, with the prototype links, overlays and hover states.
    </p>
    <ol class="mt-5 flex flex-col gap-3.5">
      <li v-for="([title, text], i) in STEPS" :key="title" class="flex gap-3">
        <span class="flex size-5 shrink-0 items-center justify-center rounded-full bg-bg-secondary font-semibold text-fg-secondary">{{ i + 1 }}</span>
        <span>
          <span class="block font-medium">{{ title }}</span>
          <span class="block text-fg-secondary">{{ text }}</span>
        </span>
      </li>
    </ol>
    <a
      :href="GUIDE_URL"
      target="_blank"
      rel="noopener noreferrer"
      class="mt-5 inline-flex h-6 items-center rounded-[5px] border border-line px-2 font-medium hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-brand"
    >
      How to prepare a design
    </a>
    <p class="mt-4 text-fg-tertiary">{{ checking ? 'Checking the page…' : error }}</p>
  </section>
</template>
