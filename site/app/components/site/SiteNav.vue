<!-- The white pill with the site sections. The section of the current page is highlighted. -->
<script setup lang="ts">
const route = useRoute()

const LINKS = [
  { label: 'Docs', to: '/docs' },
  { label: 'Layer notation', to: '/docs/notation' },
  { label: 'Changelog', to: '/changelog' },
  { label: 'My projects', to: '/projects' },
  { label: 'GitHub', to: 'https://github.com/DenysHrytsai/Frameport' },
]

// The longest matching link wins, so /docs/notation lights up Layer notation, not Docs.
const active = computed(
  () =>
    LINKS.filter((l) => l.to.startsWith('/') && (route.path === l.to || route.path.startsWith(`${l.to}/`))).sort(
      (a, b) => b.to.length - a.to.length,
    )[0]?.to,
)
</script>

<template>
  <nav aria-label="Main" class="rounded-full border border-line bg-surface px-3 shadow-float">
    <ul class="flex items-center gap-1">
      <li v-for="link in LINKS" :key="link.to">
        <NuxtLink
          :to="link.to"
          :target="link.to.startsWith('http') ? '_blank' : undefined"
          :aria-current="active === link.to ? 'page' : undefined"
          class="flex h-12 items-center rounded-full px-3.5 text-sm font-medium transition-colors duration-200"
          :class="active === link.to ? 'bg-ice-100 text-ice-800' : 'text-ink hover:text-ice-800'"
        >
          {{ link.label }}
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
