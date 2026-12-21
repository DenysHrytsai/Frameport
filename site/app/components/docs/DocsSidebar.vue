<!-- The docs menu card: search on top, then the groups. Ctrl K (or ⌘K) jumps into the search;
     while there is a query, the matching sections replace the menu. -->
<script setup lang="ts">
import { Search } from 'lucide-vue-next'

const route = useRoute()
const query = ref('')
const input = ref<HTMLInputElement>()

// Loaded on the first focus: the sections of every article, small enough to filter in the browser.
const { data: sections, execute } = useAsyncData('docs-search', () => queryCollectionSearchSections('docs'), {
  immediate: false,
  server: false,
})

const results = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  return (sections.value ?? []).filter((s) => `${s.titles.join(' ')} ${s.title} ${s.content}`.toLowerCase().includes(q)).slice(0, 8)
})

function focusSearch(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    input.value?.focus()
  }
}
onMounted(() => addEventListener('keydown', focusSearch))
onUnmounted(() => removeEventListener('keydown', focusSearch))
watch(
  () => route.fullPath,
  () => (query.value = ''),
)
</script>

<template>
  <aside class="flex flex-col gap-[18px] rounded-3xl border border-line bg-surface px-3.5 py-4">
    <label class="flex items-center gap-2 rounded-full border border-line px-3.5 py-2.5 focus-within:border-ice-500">
      <Search class="size-[15px] shrink-0 text-ink-subtle" aria-hidden="true" />
      <input
        ref="input"
        v-model="query"
        type="search"
        placeholder="Search docs"
        aria-label="Search docs"
        class="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-subtle"
        @focus="sections || execute()"
        @keydown.esc="query = ''"
      />
      <kbd v-if="!query" class="rounded-md border border-line px-[7px] py-0.5 font-mono text-[11px] text-ink-subtle">Ctrl K</kbd>
    </label>

    <ul v-if="query.trim()" class="flex flex-col gap-0.5">
      <li v-for="r in results" :key="r.id">
        <NuxtLink :to="r.id" class="flex flex-col rounded-xl px-2.5 py-2 hover:bg-ice-50">
          <span class="text-sm text-ink">{{ r.title }}</span>
          <span class="text-xs text-ink-subtle">{{ r.titles.join(' / ') }}</span>
        </NuxtLink>
      </li>
      <li v-if="!results.length" class="px-2.5 py-2 text-sm text-ink-subtle">Nothing found</li>
    </ul>

    <nav v-else aria-label="Docs" class="flex flex-col gap-[18px]">
      <div v-for="group in DOCS_NAV" :key="group.title" class="flex flex-col gap-0.5">
        <p class="px-2.5 pb-1.5 font-mono text-[11px] font-medium tracking-[0.08em] text-ink-subtle uppercase">{{ group.title }}</p>
        <NuxtLink
          v-for="item in group.items"
          :key="item.slug"
          :to="`/docs/${item.slug}`"
          class="rounded-xl px-2.5 py-2 text-sm"
          :class="route.params.slug === item.slug ? 'bg-ice-100 font-medium text-ice-800' : 'text-ink-muted hover:bg-ice-50'"
        >
          {{ item.title }}
        </NuxtLink>
      </div>
    </nav>
  </aside>
</template>
