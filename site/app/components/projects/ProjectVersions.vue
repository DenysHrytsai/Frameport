<!-- Versions tab: every export saved under this name, newest first, each to preview or download. -->
<script setup lang="ts">
import { Download } from 'lucide-vue-next'

defineProps<{
  versions: { id: string; number: number; hasThumb: boolean; size: number; createdAt: string; meta: VersionMeta }[]
  current: string
}>()
const emit = defineEmits<{ preview: [id: string] }>()

const summary = (v: { size: number; createdAt: string; meta: VersionMeta }) =>
  [
    ago(v.createdAt),
    count(v.meta.pages.length, 'page'),
    v.meta.warnings.length ? count(v.meta.warnings.length, 'warning') : '',
    size(v.size),
  ]
    .filter(Boolean)
    .join(' · ')
</script>

<template>
  <div class="px-5 pt-8 pb-24 lg:px-10 lg:pt-14 lg:pb-32">
    <p class="max-w-[640px] text-2xl leading-snug tracking-[-0.02em] text-balance text-zinc-950">Every export saved under this name is a new version. The older ones stay here.</p>
    <ol class="mt-10 border-b-2 border-zinc-950 lg:mt-14">
      <li v-for="(v, i) in versions" :key="v.id" class="flex gap-x-8 gap-y-5 border-t border-line py-6 first:border-t-2 first:border-zinc-950 max-md:flex-col md:items-center">
        <div class="relative aspect-[16/11] w-full shrink-0 overflow-hidden px-[11%] pt-[9%] md:w-[240px] md:px-6 md:pt-5" :class="v.id === current ? 'bg-ice-300' : 'bg-zinc-100'">
          <img v-if="v.hasThumb" :src="`/api/versions/${v.id}/thumb`" alt="" class="size-full object-cover object-top" loading="lazy" />
          <EmptyFrame v-else class="absolute inset-x-[18%] inset-y-[21%]" />
        </div>
        <div class="min-w-0 flex-1">
          <h2 class="flex items-center gap-3 text-[clamp(38px,4vw,60px)] leading-none font-medium tracking-[-0.05em] text-zinc-950">
            v{{ v.number }}
            <span v-if="i === 0" class="rounded-full bg-ice-300 px-3 py-1 text-base leading-snug tracking-normal">Latest</span>
          </h2>
          <p class="mt-2.5 text-base text-ink-muted">{{ summary(v) }}</p>
        </div>
        <div class="flex gap-2.5 max-md:*:flex-1 max-md:*:justify-center">
          <UiButton size="sm" @click="emit('preview', v.id)">Preview</UiButton>
          <UiButton :to="`/api/versions/${v.id}/zip`" size="sm" :icon="Download" external download>Download</UiButton>
        </div>
      </li>
    </ol>
  </div>
</template>
