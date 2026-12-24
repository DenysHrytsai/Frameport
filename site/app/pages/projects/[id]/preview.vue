<!-- The saved export as a finished site, filling the window: "Open in new tab" on the project page. -->
<script setup lang="ts">
import { compileProject } from '#preview/compile'
import PreviewFrame from '#preview/PreviewFrame.vue'

definePageMeta({ middleware: 'auth', layout: false })

const route = useRoute()
const versionId = computed(() => (typeof route.query.v === 'string' ? route.query.v : undefined))
const path = ref(typeof route.query.page === 'string' ? route.query.page : '/')
const { data: files, error } = useProjectFiles(versionId)
const payload = computed(() => (files.value ? compileProject(files.value.texts) : null))
useSeoMeta({ title: 'Preview — Frameport' })

const width = ref(1440)
const fit = () => {
  width.value = innerWidth
}
onMounted(() => {
  fit()
  addEventListener('resize', fit)
})
onUnmounted(() => removeEventListener('resize', fit))
</script>

<template>
  <div class="site flex h-dvh overflow-hidden bg-white">
    <PreviewFrame v-if="payload && files" v-model:path="path" :payload="payload" :assets="files.assets" :width="width" :zoom="1" />
    <p v-else class="m-auto text-base text-ink-muted" role="status">{{ error ? "The export didn't open. Reload the page to try again." : 'Unpacking the export…' }}</p>
  </div>
</template>

<style scoped>
.site :deep(iframe) {
  border-radius: 0;
  box-shadow: none;
}
</style>
