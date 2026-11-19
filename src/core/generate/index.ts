// IR -> files of a Nuxt project. Pure: assets arrive as ready URLs.

import { fontSource, fontWarning } from '../fonts.ts'
import { childNodes, type IRDocument, type IRNode, type IROverlay, type IRWarning } from '../ir.ts'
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
  // A page spans the screen whatever the frame's own sizing: a page frame that hugs its
  // content in Figma must not pass "hug" on to its sections (they'd keep the design width).
  const pages = pairPages(doc.pages.map((p) => ({ ...p, root: { ...p.root, sizing: { ...p.root.sizing, h: 'fixed' as const } } })))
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
