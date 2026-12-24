<script setup lang="ts">
import { BookOpen, ChevronDown, CloudUpload, Code, Download, Eye, Layers, SlidersHorizontal, TriangleAlert } from 'lucide-vue-next'
import { computed, ref, shallowRef, watch } from 'vue'
import type { Issue } from '../src/core/lint.ts'
import type { Account, ProjectView, SelectedLayer } from '../src/core/messages.ts'
import AccountAvatar from './components/AccountAvatar.vue'
import ExportSheet from './components/ExportSheet.vue'
import FrameportMark from './components/FrameportMark.vue'
import IconButton from './components/IconButton.vue'
import InspectView from './components/InspectView.vue'
import IssuesView from './components/IssuesView.vue'
import PagesView from './components/PagesView.vue'
import PreviewView from './components/PreviewView.vue'
import ProfileView from './components/ProfileView.vue'
import ResizeHandles from './components/ResizeHandles.vue'
import SettingsView from './components/SettingsView.vue'
import SignInView from './components/SignInView.vue'
import UiButton from './components/UiButton.vue'
import UiToggle from './components/UiToggle.vue'
import WelcomeView from './components/WelcomeView.vue'
import { download, onMessage, send, zip } from './plugin.ts'
import { compileProject, type PreviewPayload } from './preview/compile.ts'
import { SITE_URL, SignedOut, save, signIn, signOut } from './site.ts'

const DOCS_URL = 'https://github.com/DenysHrytsai/Frameport/blob/main/docs/notation.md'

const exporting = ref(false)
const progress = ref('')
const status = ref('')
const failed = ref(false) // the status is an error
const checking = ref(true)
const checkError = ref('')
const project = ref<ProjectView | null>(null)
const thumbs = ref<Record<string, string>>({}) // frame id -> object URL of its preview
const issues = ref<Issue[]>([])
const layer = ref<SelectedLayer | null>(null)
const count = ref(0)

const tab = ref<'pages' | 'inspect' | 'issues'>('pages')
const view = ref<'tabs' | 'preview' | 'settings' | 'profile'>('tabs')
const sheet = ref(false) // the export options
const opened = ref<string | null>(null) // route or overlay id shown in Inspect
const route = ref('/') // the page in the site preview
// The project with real images, compiled for the live preview; built once per check, on demand.
const preview = shallowRef<{ payload: PreviewPayload; assets: Record<string, Uint8Array | string> } | null>(null)
const previewing = ref(false)
const name = ref('')
const selectionOnly = ref(false)
const bench = ref(false) // Figma screenshots of the frames in the zip, for scripts/bench.ts
const components = ref('') // the team's components, saved in the Figma file
let savedComponents = ''
watch(components, (text) => {
  if (text === savedComponents) return
  savedComponents = text
  send({ type: 'components', text })
})
// The site account exports are saved to (kept by the main thread in clientStorage).
// Nothing works until there is one: the plugin shows Sign in first.
const account = ref<Account | null>(null)
const accountLoaded = ref(false) // the main thread has said whether one is saved
// Nothing to show yet: no account answer, or no first look at the page.
const loading = computed(
  () =>
    !accountLoaded.value || (!!account.value && !project.value && checking.value && (view.value === 'tabs' || view.value === 'preview')),
)
const signing = ref<AbortController | null>(null)
function setAccount(a: Account | null) {
  account.value = a
  send({ type: 'account', account: a && { ...a } }) // a plain copy: a Vue proxy can't be posted
}
const saving = computed({
  get: () => account.value?.save ?? false,
  set: (on: boolean) => {
    if (account.value) setAccount({ ...account.value, save: on })
  },
})
async function startSignIn() {
  const controller = new AbortController()
  signing.value = controller
  const result = await signIn(controller.signal)
  if (controller.signal.aborted) return // Cancel has already closed it
  signing.value = null
  if (result) setAccount({ ...result, save: false })
  else setStatus('Sign in didn’t finish. Press Sign in to try again.', true)
}
const PROVIDERS: Record<string, string> = { figma: 'Figma', github: 'GitHub', google: 'Google' }
const signedInWith = computed(() => {
  if (!account.value) return null
  const via = PROVIDERS[account.value.provider] // missing for accounts saved before it was kept
  return via ? `Signed in with ${via}` : 'Signed in'
})
const menu = ref<HTMLElement>()
function openProjects() {
  menu.value?.hidePopover()
  window.open(`${SITE_URL}/projects`, '_blank')
}
async function logOut() {
  menu.value?.hidePopover()
  view.value = 'tabs'
  if (account.value) await signOut(account.value.token)
  setAccount(null)
}

const mapped = computed(() => components.value.split('\n').filter((l) => l.includes('=')).length)

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const summary = computed(() => {
  if (status.value) return status.value
  const p = project.value
  if (!p) return ''
  const parts = [plural(p.pages.length, 'page')]
  if (p.overlays.length) parts.push(plural(p.overlays.length, 'overlay'))
  if (issues.value.length) parts.push(plural(issues.value.length, 'issue'))
  return parts.join(' · ')
})

// "Exporting images 12/81…" -> 15%
const percent = computed(() => {
  const m = /(\d+)\/(\d+)/.exec(progress.value)
  return m ? Math.round((Number(m[1]) / Math.max(1, Number(m[2]))) * 100) : null
})

function setStatus(text: string, error = false) {
  status.value = text
  failed.value = error
}

function exportProject() {
  exporting.value = true
  setStatus('')
  progress.value = 'Reading the design…'
  send({ type: 'export', name: name.value.trim() || undefined, selection: selectionOnly.value, bench: bench.value, save: saving.value })
}

function openPreview(r?: string) {
  const p = project.value
  if (!p?.pages.length) return
  route.value = r && p.pages.some((x) => x.route === r) ? r : (layer.value?.route ?? p.pages[0].route)
  view.value = 'preview'
  if (previewing.value || preview.value) return
  previewing.value = true
  progress.value = 'Building the site…'
  send({ type: 'preview' })
}

function check() {
  checking.value = true
  send({ type: 'check' })
}

const focus = (nodeId: string) => send({ type: 'focus', nodeId })
const dump = () => send({ type: 'dump' })

// The frames behind what Inspect has open: selecting one of them (Show in Figma) keeps it open.
const openedFrames = computed(() => {
  const p = project.value
  const page = p?.pages.find((x) => x.route === opened.value)
  return page ? page.frames.map((f) => f.id) : [opened.value]
})

onMessage(async (msg) => {
  switch (msg.type) {
    case 'progress':
      progress.value = msg.message
      return
    case 'check':
      checking.value = false
      issues.value = msg.issues
      project.value = msg.project
      checkError.value = msg.error ?? ''
      for (const url of Object.values(thumbs.value)) URL.revokeObjectURL(url)
      thumbs.value = {}
      preview.value = null
      if (view.value === 'preview') {
        if (msg.project?.pages.length) openPreview(route.value)
        else view.value = 'tabs'
      }
      if (
        opened.value &&
        !msg.project?.pages.some((p) => p.route === opened.value) &&
        !msg.project?.overlays.some((o) => o.id === opened.value)
      )
        opened.value = null
      return
    case 'preview':
      previewing.value = false
      try {
        preview.value = { payload: compileProject(msg.files), assets: msg.assets }
      } catch (e) {
        setStatus(`Couldn't prepare the preview: ${e instanceof Error ? e.message : String(e)}`, true)
      }
      return
    case 'thumb':
      thumbs.value = { ...thumbs.value, [msg.id]: URL.createObjectURL(new Blob([msg.png as BlobPart], { type: 'image/png' })) }
      return
    case 'account':
      account.value = msg.account
      accountLoaded.value = true
      return
    case 'settings':
      savedComponents = msg.components
      components.value = msg.components
      return
    case 'selection':
      layer.value = msg.layer
      count.value = msg.count
      if (msg.layer && opened.value && !openedFrames.value.includes(msg.layer.id)) opened.value = null
      return
    case 'files':
      try {
        progress.value = 'Zipping…'
        const blob = await zip(msg.files)
        download(blob, `${msg.name}.zip`)
        let done = msg.warnings ? `Exported ${msg.name}.zip · ${msg.warnings} warnings inside` : `Exported ${msg.name}.zip`
        if (msg.save && account.value) {
          progress.value = 'Saving to My projects…'
          try {
            const { number } = await save(account.value.token, msg.name, blob, msg.save.meta, msg.save.thumb)
            done += ` · saved to My projects as v${number}`
          } catch (e) {
            if (e instanceof SignedOut) {
              sheet.value = false
              setAccount(null) // back to the Sign in screen
            }
            const why = e instanceof SignedOut ? 'sign in again' : e instanceof Error ? e.message : String(e)
            return setStatus(`${done}, but not saved to My projects: ${why}`, true)
          }
        }
        setStatus(done)
      } catch (e) {
        setStatus(`Couldn't save the zip: ${e instanceof Error ? e.message : String(e)}`, true)
      } finally {
        exporting.value = false
      }
      return
    case 'dump':
      download(new Blob([msg.json], { type: 'application/json' }), 'frameport-dump.json')
      setStatus(`Dump saved (${Math.round(msg.json.length / 1024)} KB)`)
      return
    case 'error':
      exporting.value = false
      previewing.value = false
      checking.value = false
      setStatus(msg.message, true)
  }
})

function showTab(t: typeof tab.value) {
  tab.value = t
  view.value = 'tabs'
}

function openItem(id: string) {
  opened.value = id
  showTab('inspect')
}

const TABS = computed(() => [
  { id: 'pages' as const, label: 'Pages', icon: Layers, count: project.value?.pages.length },
  { id: 'inspect' as const, label: 'Inspect', icon: Code, count: undefined },
  { id: 'issues' as const, label: 'Issues', icon: TriangleAlert, count: issues.value.length || undefined },
])
</script>

<template>
  <div class="relative flex h-screen flex-col">
    <header class="flex shrink-0 items-center gap-1 py-2.5 pr-2.5 pl-4">
      <div class="flex min-w-0 flex-1 items-center">
        <template v-if="account && !loading">
          <button
            type="button"
            class="mr-1 cursor-pointer rounded-full transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            title="Your account"
            aria-label="Your account"
            :aria-pressed="view === 'profile'"
            @click="view = view === 'profile' ? 'tabs' : 'profile'"
          >
            <AccountAvatar :account="account" class="size-9 text-body" />
          </button>
          <button
            type="button"
            popovertarget="account-menu"
            class="account flex h-8 cursor-pointer items-center gap-2 rounded-full pr-2 pl-3 font-medium transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
          >
            My projects
            <ChevronDown class="size-4 text-fg-secondary" aria-hidden="true" />
          </button>
          <div id="account-menu" ref="menu" popover class="account-menu m-0 min-w-48 rounded-[20px] border border-line bg-surface p-1 text-fg shadow-lg">
            <p class="px-3 pt-1.5 pb-2 text-small text-fg-tertiary">{{ signedInWith }} as {{ account.name }}</p>
            <button type="button" class="w-full cursor-pointer rounded-full px-3 py-1.5 text-left hover:bg-hover" @click="openProjects">Open My projects</button>
            <button type="button" class="w-full cursor-pointer rounded-full px-3 py-1.5 text-left hover:bg-hover" @click="logOut">Sign out</button>
          </div>
        </template>
      </div>
      <UiButton variant="ghost" :href="DOCS_URL">
        <BookOpen aria-hidden="true" />
        Docs
      </UiButton>
      <IconButton v-if="account" label="Settings" :active="view === 'settings'" @click="view = view === 'settings' ? 'tabs' : 'settings'">
        <SlidersHorizontal />
      </IconButton>
    </header>

    <nav v-if="account && project && (view === 'tabs' || view === 'preview')" class="flex shrink-0" aria-label="Sections">
      <button
        v-for="t in TABS"
        :key="t.id"
        type="button"
        class="group flex h-11 flex-1 cursor-pointer items-center justify-center border-b px-1 font-medium transition-colors focus-visible:outline-none"
        :class="tab === t.id && view === 'tabs' ? 'border-b-2 border-brand text-fg' : 'border-line text-fg-tertiary hover:text-fg-secondary'"
        :aria-current="tab === t.id && view === 'tabs' ? 'page' : undefined"
        @click="showTab(t.id)"
      >
        <span
          class="flex h-8 items-center gap-1.5 rounded-full px-3 transition-colors group-focus-visible:outline-2 group-focus-visible:outline-focus [&_svg]:size-4"
          :class="{ 'group-hover:bg-hover': !(tab === t.id && view === 'tabs') }"
        >
          <component :is="t.icon" aria-hidden="true" />
          {{ t.label }}
          <span
            v-if="t.count"
            class="flex h-5 items-center rounded-full px-[7px] text-caption"
            :class="tab === t.id && view === 'tabs' ? 'bg-brand-soft text-fg-brand' : 'bg-hover text-fg-secondary'"
          >
            {{ t.count }}
          </span>
        </span>
      </button>
    </nav>

    <main class="min-h-0 flex-1" :class="view === 'preview' ? 'flex flex-col' : 'overflow-y-auto'">
      <!-- Centered in the window: the header around it changes height as the account arrives. -->
      <div v-if="loading" class="pointer-events-none fixed inset-0 flex items-center justify-center" role="status" aria-label="Loading">
        <FrameportMark class="size-16 motion-safe:animate-[spin_1.6s_linear_infinite]" />
      </div>
      <SignInView v-else-if="!account" :signing="!!signing" :error="status" @sign-in="setStatus(''), startSignIn()" @cancel="signing?.abort(), signing = null" />
      <ProfileView v-else-if="view === 'profile'" :account="account" :signed-in-with="signedInWith" @settings="view = 'settings'" @sign-out="logOut" @close="view = 'tabs'" />
      <SettingsView
        v-else-if="view === 'settings'"
        v-model:components="components"
        @dump="dump"
        @close="view = 'tabs'"
      />
      <WelcomeView v-else-if="!project" :error="checkError" :docs="DOCS_URL" @check="check" />
      <PreviewView v-else-if="view === 'preview'" v-model:route="route" :project="project" :preview="preview" :progress="previewing ? progress : status" />
      <PagesView
        v-else-if="tab === 'pages'"
        :project="project"
        :thumbs="thumbs"
        :title="name.trim() || project.name"
        :summary="summary"
        :checking="checking"
        :opened="opened"
        @open="openItem"
        @check="check"
      />
      <InspectView
        v-else-if="tab === 'inspect'"
        :project="project"
        :layer="layer"
        :count="count"
        :opened="opened"
        @focus="focus"
        @check="check"
        @preview="openPreview"
      />
      <IssuesView v-else :issues="issues" :checking="checking" :error="checkError" @focus="focus" @check="check" />
    </main>

    <footer v-if="account && project" class="flex shrink-0 flex-col gap-3 border-t border-line bg-subtle px-4 pt-3 pb-4">
      <div class="flex items-center gap-2 text-small font-medium text-fg-secondary">
        <CloudUpload class="size-4 shrink-0" aria-hidden="true" />
        <span class="flex-1">Save to My projects</span>
        <UiToggle v-model="saving" label="Save to My projects" />
      </div>
      <div class="flex gap-2.5">
        <UiButton v-if="view === 'preview'" variant="secondary" size="site" class="flex-1" @click="view = 'tabs'">
          <Code aria-hidden="true" />
          Back to code
        </UiButton>
        <UiButton v-else variant="secondary" size="site" class="flex-1" :disabled="!project.pages.length" @click="openPreview(opened ?? undefined)">
          <Eye aria-hidden="true" />
          Preview
        </UiButton>
        <UiButton size="site" class="flex-1" @click="sheet = true">
          <Download aria-hidden="true" />
          Export code
        </UiButton>
      </div>
    </footer>

    <ExportSheet
      v-if="sheet && project && account"
      v-model:name="name"
      v-model:selection="selectionOnly"
      v-model:bench="bench"
      v-model:save="saving"
      :account="signedInWith"
      :placeholder="project.name"
      :exporting="exporting"
      :progress="progress"
      :percent="percent"
      :status="status"
      :failed="failed"
      :mapped="mapped"
      @export="exportProject"
      @close="sheet = false"
      @components="sheet = false; view = 'settings'"
    />
    <ResizeHandles />
  </div>
</template>

<style scoped>
/* The account menu hangs under its button (CSS anchor positioning). */
.account {
  anchor-name: --account;
}
.account-menu {
  position-anchor: --account;
  inset: auto;
  top: calc(anchor(bottom) + 4px);
  left: anchor(left);
}
</style>
