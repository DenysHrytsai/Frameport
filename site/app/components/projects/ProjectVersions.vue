<!-- Versions tab: every export saved under this name, newest first, each to preview or download. -->
<script setup lang="ts">
import { Download, Eye } from 'lucide-vue-next'

defineProps<{
  versions: { id: string; number: number; hasThumb: boolean; createdAt: string; meta: VersionMeta }[]
  current: string
}>()
const emit = defineEmits<{ preview: [id: string] }>()
const BUTTON = 'flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium'
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="flex items-baseline gap-2">
      <span class="text-xl font-medium text-ice-950">{{ count(versions.length, 'version') }}</span>
      <span class="text-[13px] text-ink-muted">· every Export code with Save to My projects adds one. Older versions stay downloadable.</span>
    </p>
    <ol class="overflow-hidden rounded-3xl border border-line bg-surface">
      <li v-for="(v, i) in versions" :key="v.id" class="flex items-center gap-5 border-line p-3.5 not-first:border-t">
        <div class="flex h-16 w-[104px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-ice-100">
          <img v-if="v.hasThumb" :src="`/api/versions/${v.id}/thumb`" alt="" class="h-12 w-[84px] rounded object-cover object-top" loading="lazy" />
          <ProjectSketch v-else class="origin-center scale-25" />
        </div>
        <div class="flex flex-1 flex-col gap-1">
          <p class="flex items-center gap-2.5 font-medium text-ice-950">
            v{{ v.number }}
            <span v-if="i === 0" class="rounded-full bg-ice-100 px-2.5 py-0.5 text-xs text-ice-800">Latest</span>
            <span v-if="v.id === current" class="text-xs font-normal text-ink-subtle">open</span>
          </p>
          <p class="text-xs text-ink-muted">
            {{ ago(v.createdAt) }} · {{ count(v.meta.pages.length, 'page') }}<template v-if="v.meta.overlays.length"> · {{ count(v.meta.overlays.length, 'overlay') }}</template>
          </p>
        </div>
        <button type="button" :class="BUTTON" class="border-line text-ice-800 hover:bg-ice-50" @click="emit('preview', v.id)">
          <Eye class="size-3.5" aria-hidden="true" /> Preview
        </button>
        <a
          :href="`/api/versions/${v.id}/zip`"
          download
          :class="[BUTTON, i === 0 ? 'border-ice-950 bg-ice-950 text-ice-50 hover:bg-ice-900' : 'border-line text-ice-800 hover:bg-ice-50']"
        >
          <Download class="size-3.5" aria-hidden="true" /> Download
        </a>
      </li>
    </ol>
  </div>
</template>
