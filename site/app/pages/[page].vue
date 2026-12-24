<!-- A page of plain text (privacy, terms), set like the docs articles. -->
<script setup lang="ts">
const route = useRoute()
const path = computed(() => `/${route.params.page}`)
const { data: page } = await useAsyncData(`page-${path.value}`, () => queryCollection('pages').path(path.value).first(), {
  watch: [path],
})
if (!page.value) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })

useSeoMeta({ title: () => `${page.value?.title} — Frameport`, description: () => page.value?.description })
</script>

<template>
  <div v-if="page">
    <TitleFrame :name="`Frameport / ${page.title}`" :title="page.title" :file="`${route.params.page}.md`" />
    <article class="mx-auto max-w-[800px] px-5 pt-10 pb-24 lg:px-10 lg:pt-16 lg:pb-32">
      <ContentRenderer :value="page" class="doc" />
    </article>
  </div>
</template>
