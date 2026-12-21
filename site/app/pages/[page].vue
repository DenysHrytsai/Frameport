<!-- A page of plain text (privacy, terms) on the docs article card. -->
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
  <div class="flex justify-center px-10 pb-24">
    <article v-if="page" class="w-[824px] rounded-card border border-line bg-surface px-14 py-12 shadow-card">
      <ContentRenderer :value="page" class="doc" />
    </article>
  </div>
</template>
