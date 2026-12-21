<!-- The saved export full screen, at the chosen width: "Open in new tab" on the project page. -->
<script setup lang="ts">
import { compileProject } from '#preview/compile'
import PreviewFrame from '#preview/PreviewFrame.vue'

definePageMeta({ middleware: 'auth', layout: false })

const route = useRoute()
const versionId = computed(() => (typeof route.query.v === 'string' ? route.query.v : undefined))
const path = ref(typeof route.query.page === 'string' ? route.query.page : '/')
const width = Number(route.query.w) || 1440
const { data: files } = useProjectFiles(versionId)
const payload = computed(() => (files.value ? compileProject(files.value.texts) : null))
useSeoMeta({ title: 'Preview — Frameport' })
</script>

<template>
  <div class="flex h-dvh bg-ice-100">
    <PreviewFrame v-if="payload && files" v-model:path="path" :payload="payload" :assets="files.assets" :width="width" :zoom="1" />
  </div>
</template>
