<!-- A saved project: its home page, name and what the latest export has. Under the pointer it is
     selected, like a frame in Figma. The ⋯ menu downloads it or deletes it. -->
<script setup lang="ts">
import { Download, Ellipsis, Trash2 } from 'lucide-vue-next'

const props = defineProps<{
  project: {
    id: string
    name: string
    latest: { id: string; number: number; hasThumb: boolean; createdAt: string; meta: VersionMeta }
  }
}>()
const emit = defineEmits<{ deleted: [] }>()

const meta = computed(() => props.project.latest.meta)
const summary = computed(() =>
  [
    count(meta.value.pages.length, 'page'),
    meta.value.overlays.length ? count(meta.value.overlays.length, 'overlay') : '',
    ago(props.project.latest.createdAt),
  ]
    .filter(Boolean)
    .join(' · '),
)

const menu = useTemplateRef<HTMLElement>('menu')
const ROW = 'flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-base font-medium hover:bg-zinc-100'

async function remove() {
  menu.value?.hidePopover()
  if (!confirm(`Delete ${props.project.name} and all its versions? This can't be undone.`)) return
  await $fetch(`/api/projects/${props.project.id}`, { method: 'DELETE' })
  emit('deleted')
}
</script>

<template>
  <article class="group relative">
    <div class="relative aspect-[16/11] overflow-hidden bg-zinc-100 px-[11%] pt-[9%] transition-colors duration-300 group-focus-within:bg-ice-300 group-hover:bg-ice-300">
      <img v-if="project.latest.hasThumb" :src="`/api/versions/${project.latest.id}/thumb`" alt="" class="size-full object-cover object-top" loading="lazy" />
      <EmptyFrame v-else :name="meta.pages[0]?.name" class="absolute inset-x-[18%] inset-y-[21%]" />
      <SelectionFrame class="inset-3 text-zinc-950 opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100">
        <span class="absolute bottom-0 left-1/2 -translate-x-1/2 bg-zinc-950 px-2.5 py-1 text-sm font-medium text-white tabular-nums">v{{ project.latest.number }}</span>
      </SelectionFrame>
    </div>
    <div class="mt-5 flex items-start justify-between gap-4">
      <div class="min-w-0">
        <!-- The whole card opens the project; the menu button sits above the link. -->
        <h2 class="truncate text-card text-zinc-950">
          <NuxtLink :to="`/projects/${project.id}`" class="outline-none after:absolute after:inset-0">{{ project.name }}</NuxtLink>
        </h2>
        <p class="mt-1 text-base text-ink-muted">
          {{ summary }}<span v-if="meta.warnings.length" class="font-medium text-zinc-950"> · {{ count(meta.warnings.length, 'warning') }}</span>
        </p>
      </div>
      <button
        type="button"
        :popovertarget="`menu-${project.id}`"
        :aria-label="`${project.name} actions`"
        class="relative -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-950 hover:bg-zinc-100"
        :style="{ anchorName: `--card-${project.id}` }"
      >
        <Ellipsis class="size-6" />
      </button>
    </div>

    <div
      :id="`menu-${project.id}`"
      ref="menu"
      popover
      class="card-menu w-56 rounded-card border border-line bg-white p-2 shadow-menu"
      :style="{ positionAnchor: `--card-${project.id}` }"
    >
      <a :href="`/api/versions/${project.latest.id}/zip`" download :class="ROW" class="text-zinc-950" @click="menu?.hidePopover()">
        <Download class="size-5" aria-hidden="true" />
        Download zip
      </a>
      <button type="button" :class="ROW" class="text-danger" @click="remove">
        <Trash2 class="size-5" aria-hidden="true" />
        Delete
      </button>
    </div>
  </article>
</template>

<style scoped>
/* Under the ⋯ button, right edges lined up (CSS anchor positioning). */
.card-menu {
  margin: 0;
  inset: auto;
  top: calc(anchor(bottom) + 6px);
  right: anchor(right);
}
</style>
