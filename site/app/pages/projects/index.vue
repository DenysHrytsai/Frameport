<!-- My projects: what the person saved from the plugin, as large pictures, with search and sorting. -->
<script setup lang="ts">
import { ChevronDown, Search } from 'lucide-vue-next'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'My projects — Frameport' })

const { user } = useUserSession()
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
  <div>
    <TitleFrame :name="`${user?.name || 'Frameport'} / My projects`" title="My projects" kind="Folder" file="~/projects" />

    <ProjectsEmpty v-if="!projects.length" />
    <div v-else class="px-5 pt-8 pb-24 lg:px-10 lg:pt-14 lg:pb-32">
      <div class="flex justify-between gap-x-10 gap-y-6 max-lg:flex-col lg:items-end">
        <p class="max-w-[560px] text-2xl leading-snug tracking-[-0.02em] text-balance text-zinc-950">Saved from the Figma plugin. Each export keeps its own version.</p>
        <div class="flex gap-2.5 max-sm:flex-col lg:shrink-0">
          <label class="flex h-12 items-center gap-2.5 rounded-full bg-zinc-100 px-4.5 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-zinc-950 max-lg:flex-1 max-sm:flex-none lg:w-[300px]">
            <Search class="size-[18px] shrink-0 text-ink-muted" aria-hidden="true" />
            <input v-model="query" type="search" placeholder="Search projects" aria-label="Search projects" class="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-muted" />
          </label>
          <label class="relative flex shrink-0 items-center rounded-full whitespace-nowrap bg-zinc-100 text-base font-medium text-zinc-950 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-zinc-950">
            <select v-model="sort" aria-label="Sort projects" class="sort h-12 w-full cursor-pointer appearance-none bg-transparent pr-11 pl-5 outline-none">
              <option value="newest">Newest first</option>
              <option value="name">Name A–Z</option>
            </select>
            <ChevronDown class="pointer-events-none absolute right-4 size-5" aria-hidden="true" />
          </label>
        </div>
      </div>

      <p v-if="!shown.length" class="mt-14 text-2xl tracking-[-0.02em] text-zinc-950" role="status">No project is called “{{ query.trim() }}”.</p>
      <div v-else class="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 md:grid-cols-2 lg:mt-14 2xl:grid-cols-3">
        <ProjectCard v-for="project in shown" :key="project.id" :project="project" @deleted="refresh()" />
        <div v-if="!query.trim()" class="flex aspect-[16/11] flex-col justify-between gap-6 self-start bg-zinc-950 p-6 text-ice-300 lg:p-8">
          <p class="max-w-[340px] text-base font-medium">In the plugin, turn on Save to My projects and press Export code.</p>
          <p class="text-[clamp(34px,4vw,64px)] leading-[0.95] font-medium tracking-[-0.05em]">Save one more<br />from Figma</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The open list looks like the site's other menus. A browser without styleable selects shows its own. */
@supports (appearance: base-select) {
  .sort,
  .sort::picker(select) {
    appearance: base-select;
  }
  .sort {
    display: flex;
    align-items: center;
  }
  .sort::picker-icon {
    display: none;
  }
  .sort::picker(select) {
    inset: auto;
    top: calc(anchor(bottom) + 6px);
    right: anchor(right);
    width: max(224px, anchor-size(width));
    padding: 8px;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-card);
    background: var(--color-white);
    box-shadow: var(--shadow-menu);
  }
  .sort option {
    justify-content: space-between;
    padding: 10px 16px;
    border-radius: 999px;
    outline: none;
  }
  .sort option:is(:hover, :focus-visible) {
    background: var(--color-zinc-100);
  }
  .sort option::checkmark {
    order: 1;
  }
}
</style>
