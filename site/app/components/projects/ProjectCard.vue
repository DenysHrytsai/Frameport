<!-- A saved project: the home page picture, name, status and what the latest export has.
     The ⋯ menu downloads it or deletes it. -->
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
    `Exported ${ago(props.project.latest.createdAt)}`,
  ]
    .filter(Boolean)
    .join(' · '),
)

const menu = useTemplateRef<HTMLElement>('menu')
const ROW = 'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-ice-50'

async function remove() {
  menu.value?.hidePopover()
  if (!confirm(`Delete ${props.project.name} and all its versions? This can't be undone.`)) return
  await $fetch(`/api/projects/${props.project.id}`, { method: 'DELETE' })
  emit('deleted')
}
</script>

<template>
  <article class="relative flex flex-col rounded-3xl border border-line bg-surface p-2.5 transition-shadow duration-200 hover:shadow-card">
    <div class="h-[210px] overflow-hidden rounded-2xl bg-ice-100">
      <img
        v-if="project.latest.hasThumb"
        :src="`/api/versions/${project.latest.id}/thumb`"
        alt=""
        class="mx-auto mt-7 h-[172px] w-[336px] rounded-[10px] object-cover object-top shadow-[0_8px_24px_rgb(10_43_82/0.12)]"
        loading="lazy"
      />
      <ProjectSketch v-else class="mx-auto mt-7" />
    </div>
    <div class="flex flex-col gap-1.5 px-2.5 py-3.5">
      <div class="flex items-center gap-2.5">
        <!-- The whole card opens the project; the menu button sits above the link. -->
        <NuxtLink :to="`/projects/${project.id}`" class="truncate text-[17px] font-medium text-ice-950 after:absolute after:inset-0 after:rounded-3xl">
          {{ project.name }}
        </NuxtLink>
        <ProjectStatus :warnings="meta.warnings.length" :version="project.latest.number" />
        <button
          type="button"
          :popovertarget="`menu-${project.id}`"
          :aria-label="`${project.name} actions`"
          class="relative ml-auto rounded-full p-1 text-ink-muted hover:bg-ice-50 hover:text-ice-950"
          :style="{ anchorName: `--card-${project.id}` }"
        >
          <Ellipsis class="size-[18px]" />
        </button>
      </div>
      <p class="text-[13px] text-ink-muted">{{ summary }}</p>
    </div>

    <div
      :id="`menu-${project.id}`"
      ref="menu"
      popover
      class="card-menu w-52 rounded-panel border border-line bg-surface p-2 shadow-menu"
      :style="{ positionAnchor: `--card-${project.id}` }"
    >
      <a :href="`/api/versions/${project.latest.id}/zip`" download :class="ROW" class="text-ink" @click="menu?.hidePopover()">
        <Download class="size-4" aria-hidden="true" />
        Download zip
      </a>
      <button type="button" :class="ROW" class="text-danger" @click="remove">
        <Trash2 class="size-4" aria-hidden="true" />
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
