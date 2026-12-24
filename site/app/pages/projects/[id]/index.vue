<!-- One project: its name and latest export, then tabs: the live preview, the code, the warnings
     and the versions. The tab, version, page and width are in the address, so a reload keeps them. -->
<script setup lang="ts">
import { Download } from 'lucide-vue-next'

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
// A phone opens the site's phone width.
onMounted(() => {
  if (!q('w') && innerWidth < 640) width.value = 390
})

const version = computed(() => project.value!.versions.find((v) => v.id === versionId.value) ?? project.value!.versions[0]!)
const { data: files, error, refresh } = useProjectFiles(computed(() => version.value.id))

const TABS = computed(() => [
  { key: 'preview', label: 'Preview' },
  { key: 'code', label: 'Code' },
  { key: 'issues', label: 'Issues', count: version.value.meta.warnings.length },
  { key: 'versions', label: 'Versions' },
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
  scrollTo(0, 0)
}
</script>

<template>
  <div v-if="project">
    <TitleFrame name="My projects" :title="project.name" kind="Download" :file="`${project.name}.zip`" fit>
      <template #name>
        <NuxtLink to="/projects" class="underline-offset-4 hover:underline">My projects</NuxtLink> / v{{ version.number }}{{ version.id === latestId ? '' : ' (older)' }}
      </template>
      <p class="mt-5 text-base font-medium wrap-anywhere">{{ details }}</p>
    </TitleFrame>

    <!-- The right side is left free for the account photo, which this row scrolls under. -->
    <div class="flex items-center justify-between gap-x-6 gap-y-3 px-5 py-5 max-md:flex-col max-md:items-stretch md:pr-[104px] lg:pl-10">
      <nav class="flex gap-0.5 overflow-x-auto rounded-full bg-zinc-100 p-1 [scrollbar-width:none]" aria-label="Project">
        <button
          v-for="t in TABS"
          :key="t.key"
          type="button"
          class="flex h-11 grow items-center justify-center gap-1.5 rounded-full px-3 text-base font-medium whitespace-nowrap focus-visible:-outline-offset-2 max-[400px]:px-2 sm:px-5"
          :class="tab === t.key ? 'bg-zinc-950 text-white' : 'text-zinc-950 hover:bg-zinc-200'"
          :aria-current="tab === t.key ? 'page' : undefined"
          @click="tab = t.key"
        >
          {{ t.label }}
          <span v-if="t.count" class="tabular-nums" :class="tab === t.key ? 'text-ice-300' : 'text-ink-muted'">{{ t.count }}</span>
        </button>
      </nav>
      <UiButton :to="`/api/versions/${version.id}/zip`" variant="solid" :icon="Download" external download class="justify-center">Download zip</UiButton>
    </div>

    <ProjectPreview
      v-if="tab === 'preview' && !error"
      v-model:path="path"
      v-model:width="width"
      :files="files ?? null"
      :meta="version.meta"
      :new-tab="`/projects/${project.id}/preview?v=${version.id}&page=${encodeURIComponent(path)}&w=${width}`"
    />
    <ProjectCode v-else-if="tab === 'code' && files" :key="version.id" :texts="files.texts" :total="files.count" />
    <ProjectIssues v-else-if="tab === 'issues'" :warnings="version.meta.warnings" />
    <ProjectVersions v-else-if="tab === 'versions'" :versions="project.versions" :current="version.id" @preview="previewVersion" />
    <div v-else class="flex h-[60dvh] min-h-[320px] flex-col items-center justify-center gap-5 bg-zinc-100 px-5 text-center text-base text-ink-muted" role="status">
      <template v-if="error">
        The export didn't open.
        <UiButton variant="solid" @click="refresh()">Try again</UiButton>
      </template>
      <template v-else>Unpacking the export…</template>
    </div>
  </div>
</template>
