<!-- One project: its name and latest export, then tabs: the live preview, the code, the warnings
     and the versions. The tab, version, page and width are in the address, so a reload keeps them. -->
<script setup lang="ts">
import { Code, Download, Eye, RefreshCw, TriangleAlert } from 'lucide-vue-next'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const router = useRouter()
const id = String(route.params.id)
const { data: project } = await useFetch(`/api/projects/${id}`)
if (!project.value) throw createError({ statusCode: 404, statusMessage: 'Project not found', fatal: true })
useSeoMeta({ title: () => `${project.value?.name} — Frameport` })

// Tab, version, page and width live here and are mirrored into the address (defaults left out),
// so a reload or a shared link opens the same view.
const latestId = project.value.versions[0]!.id
const q = (key: string) => (typeof route.query[key] === 'string' ? (route.query[key] as string) : undefined)
const tab = ref(q('tab') ?? 'preview')
const versionId = ref(q('v') ?? latestId)
const path = ref(q('page') ?? '/')
const width = ref(Number(q('w')) || 1440)
watch([tab, versionId, path, width], () => {
  router.replace({
    query: {
      tab: tab.value === 'preview' ? undefined : tab.value,
      v: versionId.value === latestId ? undefined : versionId.value,
      page: path.value === '/' ? undefined : path.value,
      w: width.value === 1440 ? undefined : String(width.value),
    },
  })
})

const version = computed(() => project.value!.versions.find((v) => v.id === versionId.value) ?? project.value!.versions[0]!)
const latest = computed(() => version.value.id === latestId)
const { data: files } = useProjectFiles(computed(() => version.value.id))

const TABS = computed(() => [
  { key: 'preview', label: 'Preview', icon: Eye },
  { key: 'code', label: 'Code', icon: Code },
  { key: 'issues', label: 'Issues', icon: TriangleAlert, count: version.value.meta.warnings.length },
  { key: 'versions', label: 'Versions', icon: RefreshCw },
])

const details = computed(() =>
  [
    `Exported ${ago(version.value.createdAt)}${version.value.meta.file ? ` from “${version.value.meta.file}”` : ''}`,
    files.value ? count(files.value.count, 'file') : '',
    size(version.value.size),
  ]
    .filter(Boolean)
    .join(' · '),
)

function previewVersion(v: string) {
  versionId.value = v
  tab.value = 'preview'
}
</script>

<template>
  <div v-if="project" class="flex flex-col gap-6 px-20 pb-24">
    <div class="flex items-end justify-between gap-6">
      <div class="flex flex-col gap-3.5">
        <NuxtLink to="/projects" class="text-sm font-medium text-ice-800 hover:text-ice-950">← My projects</NuxtLink>
        <div class="flex items-center gap-3">
          <h1 class="text-[44px] leading-[50px] font-medium tracking-[-0.03em] text-ice-950">{{ project.name }}</h1>
          <span class="rounded-full bg-ice-100 px-2.5 py-1 text-xs font-medium text-ice-800">v{{ version.number }}{{ latest ? ' · latest' : '' }}</span>
          <ProjectStatus :warnings="version.meta.warnings.length" :version="1" />
        </div>
        <p class="text-[15px] text-ink-muted">{{ details }}</p>
      </div>
      <UiButton :to="`/api/versions/${version.id}/zip`" variant="solid" size="sm" :icon="Download" external download>Download zip</UiButton>
    </div>

    <nav class="flex w-fit gap-1 rounded-full border border-line bg-surface p-1" aria-label="Project">
      <button
        v-for="t in TABS"
        :key="t.key"
        type="button"
        class="flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium"
        :class="tab === t.key ? 'bg-ice-100 text-ice-800' : 'text-ink-muted hover:text-ice-950'"
        :aria-current="tab === t.key ? 'page' : undefined"
        @click="tab = t.key"
      >
        <component :is="t.icon" class="size-4" aria-hidden="true" />
        {{ t.label }}
        <span v-if="t.count" class="rounded-full bg-warning/12 px-[7px] py-px text-xs text-warning">{{ t.count }}</span>
      </button>
    </nav>

    <ProjectPreview
      v-if="tab === 'preview'"
      v-model:path="path"
      v-model:width="width"
      :files="files ?? null"
      :meta="version.meta"
      :new-tab="`/projects/${project.id}/preview?v=${version.id}&page=${encodeURIComponent(path)}&w=${width}`"
    />
    <template v-else-if="tab === 'code'">
      <ProjectCode v-if="files" :key="version.id" :texts="files.texts" :count="files.count" />
      <p v-else class="text-sm text-ink-muted">Unpacking the export…</p>
    </template>
    <ProjectIssues v-else-if="tab === 'issues'" :warnings="version.meta.warnings" />
    <ProjectVersions v-else :versions="project.versions" :current="version.id" @preview="previewVersion" />
  </div>
</template>
