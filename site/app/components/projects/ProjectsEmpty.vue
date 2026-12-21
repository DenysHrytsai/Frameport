<!-- No projects yet: the plugin's footer with the Save to My projects switch shown on, and the way to it. -->
<script setup lang="ts">
import { CloudUpload, Download, Eye } from 'lucide-vue-next'
</script>

<template>
  <div class="flex flex-col items-center gap-7 pt-[130px]">
    <div class="overflow-hidden rounded-[20px] border border-line bg-surface shadow-card" aria-hidden="true">
      <div class="relative flex w-[438px] flex-col gap-3 bg-zinc-50 px-4 pt-3 pb-4">
        <div class="flex items-center gap-2">
          <CloudUpload class="size-4 text-ink-muted" />
          <span class="flex-1 text-xs font-medium text-ink-muted">Save to My projects</span>
          <span class="flex h-[18px] w-8 items-center justify-end rounded-full bg-ice-500 p-0.5"><span class="size-3.5 rounded-full bg-white" /></span>
        </div>
        <div class="flex gap-2.5">
          <span class="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface font-medium text-ink">
            <Eye class="size-[18px]" /> Preview
          </span>
          <span class="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-ice-500 font-medium text-ink">
            <Download class="size-[18px]" /> Export code
          </span>
        </div>
        <span class="absolute top-[5px] left-2 h-8 w-[422px] rounded-[10px] border-2 border-ice-500" />
      </div>
    </div>
    <div class="flex flex-col items-center gap-2.5 text-center">
      <h2 class="text-[32px] leading-[38px] font-medium tracking-[-0.02em] text-ice-950">No projects yet</h2>
      <p class="w-[460px] text-ink-muted">In the Figma plugin, turn on Save to My projects and press Export code. The export shows up here.</p>
    </div>
    <div class="flex gap-2.5">
      <UiButton :to="PLUGIN_URL" variant="solid" size="sm">Install for Figma</UiButton>
      <UiButton to="/docs/first-export" size="sm" class="border border-line">Read the guide</UiButton>
    </div>
  </div>
</template>
