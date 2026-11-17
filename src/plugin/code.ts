import { generateProject, usedPages } from '../core/generate/index.ts'
import type { CodeToUi, UiToCode } from '../core/messages.ts'
import { slugify } from '../core/slug.ts'
import { fetchAssets } from './assets.ts'
import { dumpSelection } from './dump.ts'
import { extractDocument } from './extract.ts'

figma.showUI(__html__, { width: 280, height: 180, themeColors: true })

function send(msg: CodeToUi) {
  figma.ui.postMessage(msg)
}

async function exportProject() {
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
  send({ type: 'files', name, files: { ...files, ...assets.files }, warnings: warnings.length })
}

figma.ui.onmessage = async (msg: UiToCode) => {
  try {
    if (msg.type === 'export') await exportProject()
    else if (msg.type === 'dump') send({ type: 'dump', json: await dumpSelection() })
  } catch (e) {
    send({ type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
