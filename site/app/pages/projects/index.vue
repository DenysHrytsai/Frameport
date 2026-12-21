<!-- My projects: what the person saved from the plugin, as cards, with search and sorting. -->
<script setup lang="ts">
import { ChevronDown, CloudUpload, Search } from 'lucide-vue-next'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'My projects — Frameport' })

const { data: projects, refresh } = await useFetch('/api/projects', { default: () => [] })
const query = ref('')
const sort = ref<'newest' | 'name'>('newest')

const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = projects.value.filter((p) => p.name.toLowerCase().includes(q))
  // The API already sends the newest first.
  return sort.value === 'name' ? list.toSorted((a, b) => a.name.localeCompare(b.name)) : list
})
</script>

<template>
  <div class="px-20 pb-24">
    <div class="flex items-end justify-between gap-6">
      <div class="flex flex-col gap-2.5">
        <h1 class="text-5xl leading-[54px] font-medium tracking-[-0.03em] text-ice-950">My projects</h1>
        <p class="text-ink-muted">Projects saved from the Figma plugin. Each export keeps its own version.</p>
      </div>
      <div v-if="projects.length" class="flex items-center gap-2.5">
        <label class="flex w-[280px] items-center gap-2.5 rounded-full border border-line bg-surface px-[18px] py-3 focus-within:border-ice-500">
          <Search class="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
          <input v-model="query" type="search" placeholder="Search projects" aria-label="Search projects" class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-subtle" />
        </label>
        <label class="relative flex items-center rounded-full border border-line bg-surface text-sm font-medium text-ice-800 focus-within:border-ice-500">
          <select v-model="sort" aria-label="Sort projects" class="cursor-pointer appearance-none bg-transparent py-3 pr-10 pl-[18px] outline-none">
            <option value="newest">Newest first</option>
            <option value="name">Name A–Z</option>
          </select>
          <ChevronDown class="pointer-events-none absolute right-[18px] size-4" aria-hidden="true" />
        </label>
      </div>
    </div>

    <ProjectsEmpty v-if="!projects.length" />
    <div v-else class="mt-[38px] grid grid-cols-[repeat(auto-fill,minmax(360px,1fr))] gap-6">
      <ProjectCard v-for="project in shown" :key="project.id" :project="project" @deleted="refresh()" />
      <div class="flex min-h-[305px] flex-col items-center justify-center gap-2.5 rounded-3xl border-[1.5px] border-dashed border-ice-300 text-center">
        <span class="flex size-12 items-center justify-center rounded-full bg-ice-100 text-ice-800"><CloudUpload class="size-[22px]" aria-hidden="true" /></span>
        <p class="text-[17px] font-medium text-ice-950">Save a new project from Figma</p>
        <p class="w-[300px] text-sm leading-[21px] text-ink-muted">In the plugin, turn on Save to My projects and press Export code.</p>
      </div>
    </div>
  </div>
</template>
