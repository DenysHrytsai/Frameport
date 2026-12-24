<!-- Issues tab: the export's warnings. The same warning on many layers is one row with its layers. -->
<script setup lang="ts">
const props = defineProps<{ warnings: VersionMeta['warnings'] }>()

const SHOWN = 6
const rows = computed(() => {
  const byMessage = new Map<string, { group: string; message: string; total: number; layers: Map<string, number> }>()
  for (const w of props.warnings) {
    const key = `${w.group}\n${w.message}`
    const row = byMessage.get(key) ?? { group: w.group, message: w.message, total: 0, layers: new Map() }
    const layer = [w.page, w.layer].filter(Boolean).join(' › ')
    row.total++
    if (layer) row.layers.set(layer, (row.layers.get(layer) ?? 0) + 1)
    byMessage.set(key, row)
  }
  return [...byMessage.values()].map((row) => ({ ...row, layers: [...row.layers] }))
})
const opened = ref(new Set<number>()) // the rows that show all their layers
</script>

<template>
  <div class="px-5 pt-8 pb-24 lg:px-10 lg:pt-14 lg:pb-32">
    <p class="max-w-[640px] text-2xl leading-snug tracking-[-0.02em] text-balance text-zinc-950">
      <template v-if="warnings.length">
        Nothing here blocks the export: the site runs, but these places can look different from the design. <NuxtLink to="/docs/issues" class="underline decoration-ice-400 decoration-2 underline-offset-4 hover:bg-ice-200">What they mean</NuxtLink>
      </template>
      <template v-else>No warnings: everything in this export was turned into code as it was drawn.</template>
    </p>
    <ul v-if="rows.length" class="mt-10 border-b-2 border-zinc-950 lg:mt-14">
      <li v-for="(row, i) in rows" :key="i" class="grid gap-x-10 gap-y-4 border-t border-line py-6 first:border-t-2 first:border-zinc-950 lg:grid-cols-2 lg:py-8">
        <div>
          <p class="text-base font-medium text-ink-muted">{{ row.group }}{{ row.total > 1 ? ` · ${row.total} times` : '' }}</p>
          <h2 class="mt-1.5 text-card wrap-anywhere text-zinc-950">{{ row.message }}</h2>
        </div>
        <ul v-if="row.layers.length" class="flex flex-wrap content-start gap-2 lg:pt-1" aria-label="Layers">
          <li v-for="[layer, times] in row.layers.slice(0, opened.has(i) ? undefined : SHOWN)" :key="layer" class="rounded-2xl bg-ice-200 px-3.5 py-1.5 text-base wrap-anywhere text-zinc-950">{{ layer }}{{ times > 1 ? ` ×${times}` : '' }}</li>
          <li v-if="row.layers.length > SHOWN && !opened.has(i)">
            <button type="button" class="rounded-full bg-zinc-100 px-3.5 py-1.5 text-base font-medium text-zinc-950 hover:bg-zinc-200" @click="opened.add(i)">{{ row.layers.length - SHOWN }} more</button>
          </li>
        </ul>
      </li>
    </ul>
  </div>
</template>
