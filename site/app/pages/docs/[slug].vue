<!-- One article of the docs: the menu, the article card and its contents, as in the Figma file. -->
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
  <div class="grid grid-cols-[272px_824px_1fr] items-start gap-x-6 px-10 pb-24">
    <DocsSidebar class="sticky top-[116px]" />

    <article v-if="page" class="flex flex-col gap-5 rounded-card border border-line bg-surface px-14 py-12 shadow-card">
      <p class="flex gap-2 text-[13px]">
        <span class="font-medium text-ice-800">{{ entry?.group }}</span>
        <span class="text-ink-subtle">/</span>
        <span class="text-ink-subtle">{{ page.title }}</span>
      </p>
      <ContentRenderer :value="page" class="doc" />

      <nav aria-label="Previous and next" class="mt-1 flex gap-3 border-t border-line pt-5">
        <NuxtLink v-if="prev" :to="`/docs/${prev.slug}`" class="doc-step">
          <span class="text-xs text-ink-subtle">Previous</span>
          <span class="text-[15px] font-medium text-ice-800">← {{ prev.title }}</span>
        </NuxtLink>
        <NuxtLink v-if="next" :to="`/docs/${next.slug}`" class="doc-step ml-auto items-end">
          <span class="text-xs text-ink-subtle">Next</span>
          <span class="text-[15px] font-medium text-ice-800">{{ next.title }} →</span>
        </NuxtLink>
      </nav>
    </article>

    <DocsToc v-if="page" :links="page.body.toc?.links ?? []" :file="`docs/${slug}.md`" class="sticky top-[132px] ml-2 pt-4" />
  </div>
</template>

<style scoped>
.doc-step {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 4px;
  max-width: calc(50% - 6px);
  border: 1px solid var(--color-line);
  border-radius: 16px;
  padding: 14px 18px;
  transition: background-color 0.2s;
}

.doc-step:hover {
  background-color: var(--color-ice-50);
}
</style>
