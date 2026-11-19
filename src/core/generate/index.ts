// IR -> files of a Nuxt project. Pure: assets arrive as ready URLs.

import { fontSource, fontWarning } from '../fonts.ts'
import { childNodes, type IRBox, type IRDocument, type IRNode, type IROverlay, type IRPage, type IRWarning } from '../ir.ts'
import { collectData, dataFiles, notationWarnings } from './data.ts'
import {
  attachNarrowShell,
  type Base,
  detectShell,
  nameGroups,
  renderApp,
  renderComponent,
  renderLayout,
  renderOverlay,
  renderPage,
  type Shell,
} from './files.ts'
import { type FontUsage, projectFiles } from './project.ts'
import { pairPages, type ResponsivePage, widest } from './responsive.ts'
import type { Registry } from './vue.ts'

export { usedPages } from './responsive.ts'

// A page frame without auto layout whose blocks span its width and sit one under another
// (header, content, footer placed by hand) is a column. Kept absolute, the blocks would keep
// their designed heights and overlap as soon as text wraps differently in the browser.
// Gaps between the blocks become spacers, so the page looks as designed.
export function stackPage(root: IRBox): IRBox {
  if (root.layout || root.children.length < 2) return root
  const near = (a: number, b: number) => Math.abs(a - b) <= 1
  const blocks = [...root.children].sort((a, b) => a.y - b.y)
  if (!blocks.every((b) => near(b.x, 0) && near(b.width, root.width))) return root
  if (blocks.some((b, i) => i > 0 && b.y < blocks[i - 1].y + blocks[i - 1].height - 1)) return root

  const children: IRNode[] = []
  let bottom = 0
  for (const b of blocks) {
    if (b.y - bottom > 1) {
      const gap = Math.round((b.y - bottom) * 100) / 100
      const spacer: IRBox = {
        kind: 'box',
        id: `${b.id}:gap`,
        name: 'Spacer',
        x: 0,
        y: bottom,
        width: root.width,
        height: gap,
        sizing: { h: 'fixed', v: 'fixed' },
        absolute: false,
        style: {},
        children: [],
      }
      children.push(spacer)
    }
    children.push({ ...b, x: 0, absolute: false })
    bottom = b.y + b.height
  }
  return { ...root, children, layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' } }
}

// Page frames as pages render them: full width whatever their Figma sizing (a frame that hugs
// its content must not pass "hug" on to its sections), stacked when placed by hand.
const asPage = (p: IRPage): IRPage => ({ ...p, root: stackPage({ ...p.root, sizing: { ...p.root.sizing, h: 'fixed' } }) })

export function pageFile(route: string): string {
  return `app/pages/${route === '/' ? 'index' : route.slice(1)}.vue`
}

export function collectFonts(roots: IRNode[]): FontUsage[] {
  const fonts = new Map<string, FontUsage>()
  const walk = (n: IRNode) => {
    childNodes(n).forEach(walk)
    if (n.kind !== 'text') return
    for (const { style } of n.spans) {
      const f = fonts.get(style.family) ?? {
        family: style.family,
        weights: new Set<number>(),
        italicWeights: new Set<number>(),
        layer: { id: n.id, name: n.name },
      }
      fonts.set(style.family, f)
      ;(style.italic ? f.italicWeights : f.weights).add(style.weight)
    }
  }
  roots.forEach(walk)
  return [...fonts.values()].sort((a, b) => a.family.localeCompare(b.family))
}

function renderFiles(pages: ResponsivePage[], overlays: IROverlay[], shell: Shell | null, base: Base): Record<string, string> {
  const files: Record<string, string> = { 'app/app.vue': renderApp(overlays) }
  if (shell) files['app/layouts/default.vue'] = renderLayout(shell, base)
  for (const page of pages) files[pageFile(page.route)] = renderPage(page, shell, base, files)
  for (const o of overlays) files[`app/components/overlays/${o.name}.vue`] = renderOverlay(o, base)
  return files
}

export function generateProject(
  doc: IRDocument,
  assets: Record<string, string>,
  name: string,
): { files: Record<string, string>; warnings: IRWarning[] } {
  // One page per route; with several designs (mobile, tablet, desktop) it's responsive.
  const pages = pairPages(doc.pages.map(asPage))
  const overlays = doc.overlays ?? []
  const warnings: IRWarning[] = [...doc.warnings]
  // Header/footer are looked for in the wide designs; the narrow ones are matched to them.
  const shell = detectShell(pages.map(widest), assets)
  if (shell) attachNarrowShell(shell, pages, assets)
  // Wide designs first: when several draw a list, the widest usually shows the most of its items.
  const byWidth = pages.flatMap((p) => p.designs.map((d, i) => ({ root: d.root, rank: p.designs.length - 1 - i })))
  const roots = [...byWidth.sort((a, b) => a.rank - b.rank).map((d) => d.root), ...overlays.map((o) => o.root)]
  const data = collectData(roots, assets)

  // Two passes over the same files: first count repeated blocks, then render with components.
  const registry: Registry = { mode: 'collect', groups: new Map() }
  renderFiles(pages, overlays, shell, { assets, warnings: [], registry, data })
  nameGroups(registry)
  registry.mode = 'render'

  warnings.push(...notationWarnings(roots, data))
  const fonts = collectFonts(roots)
  for (const f of fonts) {
    if (fontSource(f.family) === 'files' && f.layer)
      warnings.push({ nodeId: f.layer.id, nodeName: f.layer.name, message: fontWarning(f.family) })
  }
  const files = {
    ...projectFiles(name, fonts),
    ...dataFiles(roots, data),
    ...renderFiles(pages, overlays, shell, { assets, warnings, registry, data }),
  }
  for (const g of registry.groups.values()) {
    if (g.used) files[`app/components/ui/${g.name}.vue`] = renderComponent(g)
  }

  if (warnings.length) {
    files['FRAMEPORT_WARNINGS.md'] = [
      '# Frameport warnings',
      '',
      'Things that were approximated or skipped while generating this project.',
      '',
      '| Layer | Node ID | Warning |',
      '|---|---|---|',
      ...warnings.map((w) => `| ${w.nodeName.replace(/\|/g, '\\|')} | ${w.nodeId} | ${w.message.replace(/\|/g, '\\|')} |`),
      '',
    ].join('\n')
  }

  return { files, warnings }
}
