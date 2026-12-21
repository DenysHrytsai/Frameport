import { generateProject, pageFile, parseComponentMap, usedPages } from '../core/generate/index.ts'
import { describeLayer, indexLayers, type LayerIndex } from '../core/inspect.ts'
import type { IRDocument, IRPage, IRWarning, WarningCategory } from '../core/ir.ts'
import { type Issue, lint } from '../core/lint.ts'
import type { Account, CodeToUi, PageView, ProjectView, SaveMeta, UiToCode } from '../core/messages.ts'
import { slugify } from '../core/slug.ts'
import { fetchAssets, previewPaths } from './assets.ts'
import { dumpSelection } from './dump.ts'
import { extractDocument } from './extract.ts'

const DEFAULT_SIZE = { width: 480, height: 640 }
const MIN_SIZE = { width: 320, height: 360 }
const MAX_WIDTH = 520 // two page cards per row, at most

type Size = typeof DEFAULT_SIZE
const clampSize = ({ width, height }: Size): Size => ({
  width: Math.min(MAX_WIDTH, Math.max(MIN_SIZE.width, Math.round(width))),
  height: Math.max(MIN_SIZE.height, Math.round(height)),
})

function send(msg: CodeToUi) {
  figma.ui.postMessage(msg)
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

// The team's components ("Button = UButton" per line), kept in the file so the whole team shares them.
const ownComponents = () => parseComponentMap(figma.root.getPluginData('components'))

// ---------- export ----------

const defaultName = () => slugify(figma.root.name) || 'frameport-site'

// The whole project with its images: for the zip and for the panel's site preview.
async function build(selection: boolean, name: string) {
  send({ type: 'progress', message: 'Reading the design…' })
  const doc = await extractDocument(selection)
  doc.pages = usedPages(doc.pages) // both designs of responsive pages

  const roots = [...doc.pages.map((p) => p.root), ...(doc.overlays ?? []).map((o) => o.root)]
  const assets = await fetchAssets(roots, doc.warnings, (done, total) =>
    send({ type: 'progress', message: `Exporting images ${done}/${total}…` }),
  )

  send({ type: 'progress', message: 'Generating code…' })
  return { doc, assets: assets.files, ...generateProject(doc, assets.paths, name, ownComponents()) }
}

async function exportProject({ name: given, selection = false, bench = false, save = false }: Extract<UiToCode, { type: 'export' }>) {
  const name = slugify(given ?? '') || defaultName()
  const { doc, files, assets, warnings } = await build(selection, name)
  const shots = bench ? await benchShots(doc.pages) : {}
  const saved = save ? { meta: saveMeta(doc, warnings), thumb: await homeShot(doc.pages) } : undefined
  send({ type: 'files', name, files: { ...files, ...assets, ...shots }, warnings: warnings.length, save: saved })
}

const GROUPS: Record<WarningCategory, string> = { notation: 'Notation', prototype: 'Prototype', pages: 'Pages', unsupported: 'Unsupported' }

// The page list, overlays and warnings for My projects, so the site needn't unpack the zip.
function saveMeta(doc: IRDocument, warnings: IRWarning[]): SaveMeta {
  const pages = new Map(doc.pages.map((p) => [p.route, { name: p.title, route: p.route }]))
  return {
    file: figma.root.name,
    pages: [...pages.values()],
    overlays: (doc.overlays ?? []).map((o) => o.root.name),
    warnings: warnings.map((w) => ({ group: GROUPS[w.category ?? 'unsupported'], message: w.message, layer: w.nodeName })),
  }
}

// The project card's picture: the home page (else the first), its widest frame, 672 px wide (2x the card).
async function homeShot(pages: IRPage[]) {
  const home = pages.filter((p) => p.route === '/')
  const page = [...(home.length ? home : pages)].sort((a, b) => b.root.width - a.root.width)[0]
  const frame = page && (await figma.getNodeByIdAsync(page.id))
  if (!frame || !('exportAsync' in frame)) return undefined
  return frame.exportAsync({ format: 'PNG', constraint: { type: 'WIDTH', value: 672 } }).catch(() => undefined)
}

async function preview() {
  const { files, assets } = await build(false, defaultName())
  send({ type: 'preview', files, assets })
}

// The frames as Figma draws them, for scripts/bench.ts to compare the site with:
// bench/<route>-<width>.png plus bench/manifest.json.
async function benchShots(pages: IRPage[]): Promise<Record<string, Uint8Array | string>> {
  const files: Record<string, Uint8Array | string> = {}
  const manifest: { file: string; route: string; width: number }[] = []
  for (const [i, p] of pages.entries()) {
    send({ type: 'progress', message: `Figma screenshots ${i}/${pages.length}…` })
    const frame = await figma.getNodeByIdAsync(p.id)
    if (!frame || !('exportAsync' in frame)) continue
    const width = Math.round(p.root.width)
    const file = `${slugify(p.route) || 'index'}-${width}.png`
    files[`bench/${file}`] = await frame.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } })
    manifest.push({ file, route: p.route, width })
  }
  files['bench/manifest.json'] = JSON.stringify(manifest, null, 2)
  return files
}

// ---------- panel: page checks and the selected layer ----------

// The last check of the page. The selection inspector reads from it, so moving around is instant.
let index: LayerIndex = new Map()
let issues: Issue[] = []

let run = 0 // the latest check; an older one stops sending thumbnails

async function check() {
  const current = ++run
  let project: ProjectView | null = null
  try {
    const doc = await extractDocument(false)
    index = indexLayers(doc)
    issues = lint(doc)
    project = projectView(doc)
    send({ type: 'check', issues, project })
  } catch (e) {
    // E.g. an empty page: nothing to check, which is not a failure of the plugin.
    index = new Map()
    issues = []
    send({ type: 'check', issues: [], project: null, error: message(e) })
  }
  sendSelection()
  if (project) await sendThumbs(project, current)
}

// What the export would make of the page, with stand-ins for images (fetching them is the slow part).
function projectView(doc: IRDocument): ProjectView {
  const copy = JSON.parse(JSON.stringify(doc)) as IRDocument // the inspector's index keeps the original
  copy.pages = usedPages(copy.pages)
  const roots = [...copy.pages.map((p) => p.root), ...(copy.overlays ?? []).map((o) => o.root)]
  const name = defaultName()
  const { files } = generateProject(copy, previewPaths(roots), name, ownComponents())

  const issuesOf = new Map<string, number>() // route or overlay name -> issues inside it
  for (const i of issues) {
    const e = index.get(i.nodeId)
    const key = e?.page?.route ?? e?.overlay?.name
    if (key) issuesOf.set(key, (issuesOf.get(key) ?? 0) + 1)
  }
  const pages = new Map<string, PageView>()
  for (const p of copy.pages) {
    const page = pages.get(p.route) ?? { route: p.route, file: pageFile(p.route), issues: issuesOf.get(p.route) ?? 0, frames: [] }
    page.frames.push({ id: p.id, name: p.name, title: p.title, breakpoint: p.breakpoint, width: p.root.width })
    pages.set(p.route, page)
  }
  for (const page of pages.values()) page.frames.sort((a, b) => b.width - a.width)
  return {
    name,
    pages: [...pages.values()],
    overlays: (copy.overlays ?? []).map((o) => ({
      id: o.id,
      name: o.name,
      frame: o.root.name,
      file: `app/components/overlays/${o.name}.vue`,
      issues: issuesOf.get(o.name) ?? 0,
    })),
    files,
  }
}

// Previews for the gallery: the widest frame of each page and each overlay, one by one.
async function sendThumbs(project: ProjectView, current: number) {
  for (const id of [...project.pages.map((p) => p.frames[0].id), ...project.overlays.map((o) => o.id)]) {
    if (current !== run) return
    const node = await figma.getNodeByIdAsync(id)
    if (!node || !('exportAsync' in node)) continue
    try {
      send({ type: 'thumb', id, png: await node.exportAsync({ format: 'PNG', constraint: { type: 'WIDTH', value: 440 } }) })
    } catch {
      // No preview for this one; the card shows an empty box.
    }
  }
}

function sendSelection() {
  const selection = figma.currentPage.selection
  const node = selection[0]
  if (!node) return send({ type: 'selection', count: 0, layer: null })
  const entry = index.get(node.id)
  send({
    type: 'selection',
    count: selection.length,
    layer: {
      id: node.id,
      name: node.name,
      figmaType: node.type,
      info: entry ? describeLayer(entry) : undefined,
      route: entry?.page?.route,
      file: entry?.page ? pageFile(entry.page.route) : entry?.overlay && `app/components/overlays/${entry.overlay.name}.vue`,
      issues: issues.filter((i) => i.nodeId === node.id),
    },
  })
}

async function focus(nodeId: string) {
  const node = await figma.getNodeByIdAsync(nodeId)
  // Scene nodes have `visible`; pages and the document don't.
  if (!node || !('visible' in node)) return
  figma.currentPage.selection = [node]
  figma.viewport.scrollAndZoomIntoView([node])
}

// ---------- start ----------

async function start() {
  const saved = (await figma.clientStorage.getAsync('size')) as Size | undefined
  figma.showUI(__html__, { ...clampSize(saved ?? DEFAULT_SIZE), themeColors: true })

  figma.ui.onmessage = async (msg: UiToCode) => {
    try {
      if (msg.type === 'export') await exportProject(msg)
      else if (msg.type === 'preview') await preview()
      else if (msg.type === 'dump') send({ type: 'dump', json: await dumpSelection() })
      else if (msg.type === 'check') await check()
      else if (msg.type === 'focus') await focus(msg.nodeId)
      else if (msg.type === 'components') {
        figma.root.setPluginData('components', msg.text)
        await check()
      } else if (msg.type === 'resize') {
        const size = clampSize(msg)
        figma.ui.resize(size.width, size.height)
        if (msg.save) await figma.clientStorage.setAsync('size', size)
      } else if (msg.type === 'account') {
        if (msg.account) await figma.clientStorage.setAsync('account', msg.account)
        else await figma.clientStorage.deleteAsync('account')
      }
    } catch (e) {
      send({ type: 'error', message: message(e) })
    }
  }

  send({ type: 'settings', components: figma.root.getPluginData('components') })
  send({ type: 'account', account: ((await figma.clientStorage.getAsync('account')) as Account | undefined) ?? null })
  figma.on('selectionchange', sendSelection)
  figma.on('currentpagechange', () => void check())
  await check()
}

void start()
