<!-- The footer of every page: one row, colored and placed by whoever shows it. -->
<script setup lang="ts">
const LINKS = [
  { label: 'Docs', to: '/docs' },
  { label: 'My projects', to: '/projects' },
  { label: 'Changelog', to: CHANGELOG_URL },
  { label: 'GitHub', to: REPO_URL },
  { label: 'Privacy', to: '/privacy' },
  { label: 'Terms', to: '/terms' },
]
// The link under the pointer, shared by every footer on the page: the last home scene draws two, and
// the one seen through the liquid can't be hovered itself.
const hovered = useState('footer-hovered', () => '')
onBeforeUnmount(() => (hovered.value = ''))
</script>

<template>
  <footer class="flex flex-wrap items-center gap-x-7 gap-y-2 text-base">
    <p class="about mr-auto">Engineering thesis project, Politechnika Opolska. Not affiliated with Figma or Nuxt.</p>
    <nav class="flex flex-wrap gap-x-7 gap-y-2" aria-label="Footer">
      <NuxtLink
        v-for="link in LINKS"
        :key="link.label"
        :to="link.to"
        class="font-medium underline-offset-4"
        :class="{ underline: hovered === link.label }"
        @pointerenter="hovered = link.label"
        @pointerleave="hovered = ''"
      >
        {{ link.label }}
      </NuxtLink>
    </nav>
  </footer>
</template>

<style scoped>
@media (max-aspect-ratio: 4 / 5) {
  .about {
    width: 100%;
  }
}
</style>
