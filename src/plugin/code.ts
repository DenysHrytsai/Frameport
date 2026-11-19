import { generateProject, usedPages } from '../core/generate/index.ts'
import { describeLayer, indexLayers, type LayerIndex } from '../core/inspect.ts'
import type { IRPage } from '../core/ir.ts'
import { type Issue, lint } from '../core/lint.ts'
import type { CodeToUi, UiToCode } from '../core/messages.ts'
import { slugify } from '../core/slug.ts'
import { fetchAssets } from './assets.ts'
import { dumpSelection } from './dump.ts'
import { extractDocument } from './extract.ts'

const DEFAULT_SIZE = { width: 320, height: 560 }
const MIN_SIZE = { width: 280, height: 360 }

function send(msg: CodeToUi) {
  figma.ui.postMessage(msg)
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

// ---------- export ----------

async function exportProject(bench = false) {
  send({ type: 'progress', message: 'Reading the design…' })
  const doc = await extractDocument()
  doc.pages = usedPages(doc.pages) // both designs of responsive pages

  const roots = [...doc.pages.map((p) => p.root), ...(doc.overlays ?? []).map((o) => o.root)]
  const assets = await fetchAssets(roots, doc.warnings, (done, total) =>
    send({ type: 'progress', message: `Exporting images ${done}/${total}…` }),
  )

  send({ type: 'progress', message: 'Generating code…' })
  const name = slugify(figma.root.name) || 'frameport-site'
  const { files, warnings } = generateProject(doc, assets.paths, name)
  const shots = bench ? await benchShots(doc.pages) : {}
  send({ type: 'files', name, files: { ...files, ...assets.files, ...shots }, warnings: warnings.length })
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

async function check() {
  try {
    const doc = await extractDocument(false)
    index = indexLayers(doc)
    issues = lint(doc)
    const routes = new Set(doc.pages.map((p) => p.route))
    send({ type: 'check', issues, summary: { pages: routes.size, overlays: doc.overlays?.length ?? 0 } })
  } catch (e) {
    // E.g. an empty page: nothing to check, which is not a failure of the plugin.
    index = new Map()
    issues = []
    send({ type: 'check', issues: [], summary: null, error: message(e) })
  }
  sendSelection()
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
  const saved = (await figma.clientStorage.getAsync('size')) as typeof DEFAULT_SIZE | undefined
  figma.showUI(__html__, { ...(saved ?? DEFAULT_SIZE), themeColors: true })

  figma.ui.onmessage = async (msg: UiToCode) => {
    try {
      if (msg.type === 'export') await exportProject(msg.bench)
      else if (msg.type === 'dump') send({ type: 'dump', json: await dumpSelection() })
      else if (msg.type === 'check') await check()
      else if (msg.type === 'focus') await focus(msg.nodeId)
      else if (msg.type === 'resize') {
        const size = { width: Math.max(MIN_SIZE.width, Math.round(msg.width)), height: Math.max(MIN_SIZE.height, Math.round(msg.height)) }
        figma.ui.resize(size.width, size.height)
        await figma.clientStorage.setAsync('size', size)
      }
    } catch (e) {
      send({ type: 'error', message: message(e) })
    }
  }

  figma.on('selectionchange', sendSelection)
  figma.on('currentpagechange', () => void check())
  await check()
}

void start()
