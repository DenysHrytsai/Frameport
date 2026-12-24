<!-- The docs menu: search on top, then the groups. Ctrl K (or ⌘K) jumps into the search; while there
     is a query, the matching sections replace the menu. On a small screen it is behind a button. -->
<script setup lang="ts">
import { ChevronDown, Search } from 'lucide-vue-next'

const route = useRoute()
const query = ref('')
const open = ref(false)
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
  () => {
    query.value = ''
    open.value = false
  },
)
</script>

<template>
  <aside>
    <button
      type="button"
      class="flex h-14 w-full items-center justify-between rounded-full bg-zinc-950 pr-5 pl-6 text-base font-medium text-white lg:hidden"
      :aria-expanded="open"
      aria-controls="docs-menu"
      @click="open = !open"
    >
      All articles
      <ChevronDown class="size-5 transition-transform duration-200" :class="{ 'rotate-180': open }" aria-hidden="true" />
    </button>

    <div id="docs-menu" class="flex flex-col gap-7 max-lg:pt-5" :class="{ 'max-lg:hidden': !open }">
      <label class="flex h-12 items-center gap-2.5 rounded-full bg-zinc-100 pr-3 pl-4.5 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-zinc-950">
        <Search class="size-[18px] shrink-0 text-ink-muted" aria-hidden="true" />
        <input
          ref="input"
          v-model="query"
          type="search"
          placeholder="Search docs"
          aria-label="Search docs"
          class="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-muted"
          @focus="sections || execute()"
          @keydown.esc="query = ''"
        />
        <kbd v-if="!query" class="rounded-full bg-white px-2.5 py-1 font-sans text-xs font-medium text-ink-muted max-lg:hidden">Ctrl K</kbd>
      </label>

      <ul v-if="query.trim()" class="flex flex-col gap-0.5">
        <li v-for="r in results" :key="r.id">
          <NuxtLink :to="r.id" class="flex flex-col rounded-2xl px-4 py-2.5 hover:bg-zinc-100">
            <span class="text-base font-medium text-ink">{{ r.title }}</span>
            <span class="text-sm text-ink-muted">{{ r.titles.join(' / ') }}</span>
          </NuxtLink>
        </li>
        <li v-if="sections && !results.length" class="px-4 py-2.5 text-base text-ink-muted">Nothing found</li>
      </ul>

      <nav v-else aria-label="Docs" class="flex flex-col gap-7">
        <div v-for="group in DOCS_NAV" :key="group.title" class="flex flex-col gap-0.5">
          <p class="px-4 pb-1.5 text-base font-medium text-zinc-950">{{ group.title }}</p>
          <NuxtLink
            v-for="item in group.items"
            :key="item.slug"
            :to="`/docs/${item.slug}`"
            class="rounded-full px-4 py-2 text-base"
            :class="route.params.slug === item.slug ? 'bg-ice-300 font-medium text-zinc-950' : 'text-ink-muted hover:bg-zinc-100 hover:text-zinc-950'"
          >
            {{ item.title }}
          </NuxtLink>
        </div>
      </nav>
    </div>
  </aside>
</template>
