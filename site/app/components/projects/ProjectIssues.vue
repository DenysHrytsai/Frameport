<!-- Issues tab: the export's warnings, as the panel listed them. -->
<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next'

defineProps<{ warnings: VersionMeta['warnings'] }>()
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="flex items-baseline gap-2">
      <span class="text-xl font-medium text-ice-950">{{ warnings.length ? count(warnings.length, 'warning') : 'No warnings' }}</span>
      <span class="text-[13px] text-ink-muted">· nothing blocks the export. The same list is in FRAMEPORT_WARNINGS.md.</span>
    </p>
    <article v-for="(w, i) in warnings" :key="i" class="flex items-start gap-4 rounded-3xl border border-line bg-surface p-5">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning/12 text-warning"><TriangleAlert class="size-[18px]" aria-hidden="true" /></span>
      <div class="flex flex-col gap-1.5">
        <h3 class="font-medium text-ice-950">{{ w.message }}</h3>
        <p class="flex items-center gap-2 text-xs">
          <span class="font-mono text-ink-muted">{{ [w.page, w.layer].filter(Boolean).join(' › ') }}</span>
          <span class="rounded-full bg-ice-100 px-2.5 py-0.5 font-medium text-ice-800">{{ w.group }}</span>
        </p>
      </div>
    </article>
  </div>
</template>
