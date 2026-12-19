<!-- Footer card: brand, the install call to action and the link columns. -->
<script setup lang="ts">
import { ArrowRight, Download } from 'lucide-vue-next'

const REPO = 'https://github.com/DenysHrytsai/Frameport'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Install plugin', to: '/sign-in' },
      { label: 'My projects', to: '/projects' },
      { label: 'Changelog', to: '/changelog' },
    ],
  },
  {
    title: 'Docs',
    links: [
      { label: 'Preparing a design', to: '/docs/preparing-designs' },
      { label: 'Layer notation', to: '/docs/notation' },
      { label: 'FAQ', to: '/docs/faq' },
    ],
  },
  {
    title: 'Project',
    links: [
      { label: 'GitHub', to: REPO },
      { label: 'MIT license', to: `${REPO}/blob/main/LICENSE` },
      { label: 'Privacy', to: '/privacy' },
    ],
  },
]
</script>

<template>
  <footer class="site-footer px-10 pt-10">
    <div class="flex gap-16 rounded-card border border-line bg-surface p-10">
      <div class="flex w-[340px] shrink-0 flex-col gap-5">
        <AppLogo />
        <p class="text-ink-muted">
          Figma frames in, a Nuxt project out.<br />
          An engineering thesis project at Politechnika Opolska.
        </p>
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-10">
        <div class="flex flex-col gap-8 rounded-panel bg-ice-100 p-9">
          <h2 class="text-display text-ice-950">Got a Figma file?</h2>
          <div class="flex items-end justify-between gap-6">
            <div class="flex flex-col gap-2">
              <p class="text-ink-muted">Turn it into a Nuxt site in about a minute.</p>
              <p class="flex gap-1.5 text-ink-muted">
                Found a design it can’t handle?
                <NuxtLink :to="`${REPO}/issues`" target="_blank" class="group inline-flex items-center gap-1 font-medium text-ice-800">
                  Open an issue
                  <ArrowRight class="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </NuxtLink>
              </p>
            </div>
            <UiButton to="/sign-in" variant="solid" size="lg" :icon="Download">Install for Figma</UiButton>
          </div>
        </div>

        <nav aria-label="Footer" class="grid grid-cols-3 gap-8">
          <div v-for="column in COLUMNS" :key="column.title" class="flex flex-col gap-3.5">
            <h3 class="text-sm font-medium text-ink-subtle">{{ column.title }}</h3>
            <ul class="contents">
              <li v-for="link in column.links" :key="link.label">
                <NuxtLink
                  :to="link.to"
                  :target="link.to.startsWith('http') ? '_blank' : undefined"
                  class="text-ink transition-colors duration-200 hover:text-ice-800"
                >
                  {{ link.label }}
                </NuxtLink>
              </li>
            </ul>
          </div>
        </nav>
      </div>
    </div>

    <div class="flex justify-between gap-6 pt-6 pb-8 text-sm text-ice-900">
      <p>© 2026 Frameport</p>
      <p>Not affiliated with Figma or Nuxt.</p>
    </div>
  </footer>
</template>
