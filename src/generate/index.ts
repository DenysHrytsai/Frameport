// IR -> files of a Nuxt project. Pure: assets arrive as ready URLs.

import { type Breakpoint, childNodes, type IRDocument, type IRNode, type IROverlay, type IRPage, type IRWarning } from '../ir.ts'
import { collectData, dataFiles, notationWarnings } from './data.ts'
import { type Base, detectShell, nameGroups, renderApp, renderComponent, renderLayout, renderOverlay, renderPage, type Shell } from './files.ts'
import { type FontUsage, projectFiles } from './project.ts'
import type { Registry } from './vue.ts'

const PREFERENCE: Breakpoint[] = ['desktop', 'tablet', 'mobile']

// One page per route, preferring the widest breakpoint.
// ponytail: other breakpoints are dropped until responsive merging (stage 7).
export function selectPages(pages: IRPage[]): IRPage[] {
  const byRoute = new Map<string, IRPage>()
  for (const page of pages) {
    const current = byRoute.get(page.route)
    if (!current || PREFERENCE.indexOf(page.breakpoint) < PREFERENCE.indexOf(current.breakpoint)) byRoute.set(page.route, page)
  }
  return [...byRoute.values()]
}

export function pageFile(route: string): string {
  return `app/pages/${route === '/' ? 'index' : route.slice(1)}.vue`
}

export function collectFonts(roots: IRNode[]): FontUsage[] {
  const fonts = new Map<string, FontUsage>()
  const walk = (n: IRNode) => {
    childNodes(n).forEach(walk)
    if (n.kind !== 'text') return
    for (const { style } of n.spans) {
      const f = fonts.get(style.family) ?? { family: style.family, weights: new Set<number>(), italicWeights: new Set<number>() }
      fonts.set(style.family, f)
      ;(style.italic ? f.italicWeights : f.weights).add(style.weight)
    }
  }
  roots.forEach(walk)
  return [...fonts.values()].sort((a, b) => a.family.localeCompare(b.family))
}

function renderFiles(pages: IRPage[], overlays: IROverlay[], shell: Shell | null, base: Base): Record<string, string> {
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
  const pages = selectPages(doc.pages)
  const overlays = doc.overlays ?? []
  const warnings: IRWarning[] = [...doc.warnings]
  const shell = detectShell(pages, assets)
  const roots = [...pages.map((p) => p.root), ...overlays.map((o) => o.root)]
  const data = collectData(roots, assets)

  // Two passes over the same files: first count repeated blocks, then render with components.
  const registry: Registry = { mode: 'collect', groups: new Map() }
  renderFiles(pages, overlays, shell, { assets, warnings: [], registry, data })
  nameGroups(registry)
  registry.mode = 'render'

  warnings.push(...notationWarnings(roots, data))
  const files = {
    ...projectFiles(name, collectFonts(roots)),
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
