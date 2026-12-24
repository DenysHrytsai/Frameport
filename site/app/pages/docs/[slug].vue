<!-- One article of the docs: its title, the menu, the text and its contents, then the way to the next one. -->
<script setup lang="ts">
const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { data: page } = await useAsyncData(`docs-${slug.value}`, () => queryCollection('docs').path(`/docs/${slug.value}`).first(), {
  watch: [slug],
})
if (!page.value) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })

const index = computed(() => DOCS_ORDER.findIndex((d) => d.slug === slug.value))
const entry = computed(() => DOCS_ORDER[index.value])
const prev = computed(() => DOCS_ORDER[index.value - 1])
const next = computed(() => DOCS_ORDER[index.value + 1])

useSeoMeta({ title: () => `${page.value?.title} — Frameport docs`, description: () => page.value?.description })
</script>

<template>
  <div v-if="page">
    <TitleFrame :name="`${entry?.group} / ${page.title}`" :title="page.title" :file="`${slug}.md`" />

    <div
      class="grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-10 px-5 pt-6 pb-24 lg:grid-cols-[240px_minmax(0,720px)] lg:px-10 lg:pt-16 lg:pb-32 xl:grid-cols-[minmax(240px,1fr)_minmax(0,720px)_minmax(200px,1fr)]"
    >
      <DocsSidebar class="lg:sticky lg:top-[108px] lg:max-h-[calc(100dvh-132px)] lg:max-w-[260px] lg:self-start lg:overflow-y-auto lg:[scrollbar-width:none]" />

      <article>
        <ContentRenderer :value="page" class="doc" />
        <p class="mt-20 flex flex-wrap gap-x-8 gap-y-3 text-base font-medium text-zinc-950">
          <NuxtLink v-if="prev" :to="`/docs/${prev.slug}`" class="underline-offset-4 hover:underline">← {{ prev.title }}</NuxtLink>
          <a :href="`${REPO_URL}/edit/main/docs/${slug}.md`" target="_blank" class="underline-offset-4 hover:underline lg:ml-auto">Edit this page on GitHub</a>
        </p>
      </article>

      <DocsToc v-if="page.body.toc?.links?.length" :links="page.body.toc.links" class="sticky top-[108px] self-start justify-self-end max-xl:hidden" />
    </div>

    <NuxtLink
      v-if="next"
      :to="`/docs/${next.slug}`"
      class="block bg-zinc-950 px-5 pt-10 pb-12 text-ice-300 transition-colors duration-300 hover:bg-ice-300 hover:text-zinc-950 lg:px-10 lg:pt-14 lg:pb-16"
    >
      <span class="text-base font-medium">Next</span>
      <span class="mt-3 -ml-[0.04em] flex flex-wrap items-end justify-between gap-x-6 text-title">
        {{ next.title }}<span aria-hidden="true">→</span>
      </span>
    </NuxtLink>
  </div>
</template>
