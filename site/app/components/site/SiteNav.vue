<!-- The white pill with the site sections. The section of the current page is highlighted, and
     a soft rounded backdrop slides under whichever link the pointer is on. -->
<script setup lang="ts">
const route = useRoute()

const LINKS = [
  { label: 'Docs', to: '/docs' },
  { label: 'Layer notation', to: '/docs/notation' },
  { label: 'Changelog', to: CHANGELOG_URL },
  { label: 'My projects', to: '/projects' },
  { label: 'GitHub', to: REPO_URL },
]

// The longest matching link wins, so /docs/notation lights up Layer notation, not Docs.
const active = computed(
  () =>
    LINKS.filter((l) => l.to.startsWith('/') && (route.path === l.to || route.path.startsWith(`${l.to}/`))).sort(
      (a, b) => b.to.length - a.to.length,
    )[0]?.to,
)

// Where the hover backdrop sits. It only fades when the pointer leaves the pill, so moving from
// link to link it slides over instead of jumping.
const hover = reactive({ left: 0, width: 0, shown: false })

function point(e: Event) {
  // The link's list item: its offset is measured from the list, which holds the backdrop.
  const el = (e.currentTarget as HTMLElement).parentElement as HTMLElement
  hover.left = el.offsetLeft
  hover.width = el.offsetWidth
  hover.shown = true
}
</script>

<template>
  <nav aria-label="Main" class="rounded-full bg-surface p-1.5">
    <ul class="relative flex items-center gap-1" @mouseleave="hover.shown = false">
      <span
        class="absolute inset-y-0 left-0 rounded-full bg-ice-50 ease-out-soft"
        :class="hover.shown ? 'opacity-100 transition-[translate,width,opacity] duration-300' : 'opacity-0 transition-opacity duration-200'"
        :style="{ translate: `${hover.left}px 0`, width: `${hover.width}px` }"
        aria-hidden="true"
      />
      <li v-for="link in LINKS" :key="link.to" class="relative">
        <NuxtLink
          :to="link.to"
          :target="link.to.startsWith('http') ? '_blank' : undefined"
          :aria-current="active === link.to ? 'page' : undefined"
          class="flex h-10 items-center rounded-full px-4 text-base font-medium"
          :class="active === link.to ? 'bg-ice-100 text-ice-800' : 'text-ink'"
          @mouseenter="point"
          @focus="point"
        >
          {{ link.label }}
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
