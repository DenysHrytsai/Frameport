<!-- No projects yet: the place of the first one, and the way to it. -->
<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
</script>

<template>
  <div class="grid grid-cols-1 items-center gap-x-16 gap-y-10 px-5 pt-8 pb-24 md:grid-cols-2 lg:px-10 lg:pt-14 lg:pb-32">
    <NuxtLink to="/docs/first-export" aria-label="How to export your first project" class="relative block aspect-[16/11] bg-zinc-100 transition-colors duration-300 hover:bg-ice-300">
      <EmptyFrame name="Your first project" class="absolute inset-x-[18%] inset-y-[21%]">
        <Plus class="absolute inset-0 m-auto size-12" :stroke-width="1.5" aria-hidden="true" />
      </EmptyFrame>
    </NuxtLink>
    <div class="max-w-[560px]">
      <h2 class="text-[clamp(40px,4.4vw,72px)] leading-[0.95] font-medium tracking-[-0.05em] text-zinc-950">No projects yet</h2>
      <p class="mt-5 text-2xl leading-snug tracking-[-0.02em] text-balance text-zinc-950">In the Figma plugin, turn on Save to My projects and press Export code. The export shows up here.</p>
      <div class="mt-8 flex flex-wrap gap-2.5">
        <UiButton to="/docs/install" variant="solid" size="lg">Install for Figma</UiButton>
        <UiButton to="/docs/first-export" size="lg">Read the guide</UiButton>
      </div>
    </div>
  </div>
</template>
