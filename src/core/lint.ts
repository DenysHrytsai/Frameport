// Design checks for the plugin panel: what will be approximated, what the designer may want to fix.
// Hints only: nothing here changes what Frameport generates. Pure.

import { fontSource, fontWarning } from './fonts.ts'
import { linkScrollNotation } from './generate/index.ts'
import { childNodes, type IRDocument, type IRNode, type IRPaint, type IRWarning, type WarningCategory } from './ir.ts'
import type { SaveMeta } from './messages.ts'

export type Severity = 'error' | 'warning' | 'hint'

export interface Issue {
  nodeId: string
  nodeName: string
  message: string
  severity: Severity
  group: 'Notation' | 'Prototype' | 'Pages' | 'Layout' | 'Fonts' | 'Unsupported' | 'Naming' | 'Colors'
}

const FROM_CATEGORY: Record<WarningCategory, Pick<Issue, 'severity' | 'group'>> = {
  notation: { severity: 'error', group: 'Notation' },
  prototype: { severity: 'warning', group: 'Prototype' },
  pages: { severity: 'warning', group: 'Pages' },
  unsupported: { severity: 'warning', group: 'Unsupported' },
}

const RANK: Record<Severity, number> = { error: 0, warning: 1, hint: 2 }

// Figma's automatic layer names ("Frame 12", "Rectangle 3").
const DEFAULT_NAME = /^(frame|group|rectangle|ellipse|vector|line|text|image|component|instance|polygon|star|section)( \d+)?$/i

// Letters to add, drop or change to turn a into b.
function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}

function walk(n: IRNode, visit: (n: IRNode, parent: IRNode | null) => void, parent: IRNode | null = null) {
  visit(n, parent)
  for (const c of childNodes(n)) walk(c, visit, n)
}

const hexRgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
const opaque = (hex: string) => hex.length === 7

// Two colors no one can tell apart (each channel within 3/255) but not equal: probably meant to be one.
function nearColors(roots: IRNode[]): { a: string; b: string; count: number; nodeId: string; nodeName: string }[] {
  const uses = new Map<string, { count: number; node: IRNode }>()
  const add = (color: string | undefined, node: IRNode) => {
    if (!color || !opaque(color)) return
    const u = uses.get(color) ?? { count: 0, node }
    u.count++
    uses.set(color, u)
  }
  for (const root of roots) {
    walk(root, (n) => {
      for (const p of n.style.fills ?? []) if (p.type === 'solid') add((p as Extract<IRPaint, { type: 'solid' }>).color, n)
      add(n.style.border?.color, n)
      if (n.kind === 'text') for (const s of n.spans) add(s.style.color, n)
    })
  }
  const colors = [...uses.keys()].sort()
  const out: ReturnType<typeof nearColors> = []
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      const [x, y] = [hexRgb(colors[i]), hexRgb(colors[j])]
      if (x.every((v, k) => Math.abs(v - y[k]) <= 3)) {
        // Point at a layer using the rarer of the two.
        const [rare, common] = uses.get(colors[i])!.count <= uses.get(colors[j])!.count ? [colors[i], colors[j]] : [colors[j], colors[i]]
        const node = uses.get(rare)!.node
        out.push({ a: rare, b: common, count: uses.get(rare)!.count, nodeId: node.id, nodeName: node.name })
      }
    }
  }
  return out
}

export function lint(doc: IRDocument): Issue[] {
  const roots = [...doc.pages.map((p) => p.root), ...(doc.overlays ?? []).map((o) => o.root)]
  const issues: Issue[] = []
  const seen = new Set<string>()
  const add = (i: Issue) => {
    const key = `${i.nodeId}|${i.message}`
    if (seen.has(key)) return
    seen.add(key)
    issues.push(i)
  }

  const scrollProblems: IRWarning[] = []
  linkScrollNotation(doc.pages, doc.overlays ?? [], scrollProblems)
  for (const w of [...doc.warnings, ...scrollProblems]) {
    add({ nodeId: w.nodeId, nodeName: w.nodeName, message: w.message, ...FROM_CATEGORY[w.category ?? 'unsupported'] })
  }

  const fontsSeen = new Set<string>()
  for (const root of roots) {
    walk(root, (n, parent) => {
      // A font the browser can't download shows as a fallback, wider or narrower than the design.
      if (n.kind === 'text') {
        for (const { style } of n.spans) {
          if (fontsSeen.has(style.family)) continue
          fontsSeen.add(style.family)
          if (fontSource(style.family) === 'files')
            add({ nodeId: n.id, nodeName: n.name, message: fontWarning(style.family), severity: 'warning', group: 'Fonts' })
        }
      }
      // Hand-placed groups of layers can't adapt to other widths.
      const placed = n.kind === 'box' ? n.children.filter((c) => c.absolute).length : 0
      if (n.kind === 'box' && !n.layout && placed >= 3) {
        add({
          nodeId: n.id,
          nodeName: n.name,
          message: "No auto layout: layers placed by hand won't adapt to other screens.",
          severity: 'warning',
          group: 'Layout',
        })
      }
      // Default names leak into component names and alt texts.
      const named = (n.kind === 'box' && n.children.length && parent) || n.kind === 'image'
      if (named && DEFAULT_NAME.test(n.name.trim())) {
        add({
          nodeId: n.id,
          nodeName: n.name,
          message: 'Default layer name: give it a meaningful one for readable code.',
          severity: 'hint',
          group: 'Naming',
        })
      }
    })
  }

  // Pages drawn for one width only (others get the same page, unchanged).
  const byRoute = new Map<string, Set<string>>()
  for (const p of doc.pages) byRoute.set(p.route, (byRoute.get(p.route) ?? new Set()).add(p.breakpoint))
  const widths = new Set(doc.pages.map((p) => p.breakpoint))
  if (widths.size > 1) {
    const alone = doc.pages.filter((p) => byRoute.get(p.route)!.size === 1)
    // A near miss in another width ("Blog Single" / "Blogs Single", "Careers Single-Tap"): name it.
    const near = (a: string, b: string) => a.startsWith(`${b}-`) || b.startsWith(`${a}-`) || editDistance(a, b) <= 2
    for (const p of alone) {
      const twin = doc.pages.find((q) => !byRoute.get(q.route)!.has(p.breakpoint) && near(p.route, q.route))
      add({
        nodeId: p.id,
        nodeName: p.name,
        message: `Only a ${p.breakpoint} design: no frame for other widths has the same page name, so this one is used for all.${twin ? ` Same page as "${twin.name}" (${twin.breakpoint})? Give both one name.` : ''}`,
        severity: 'warning',
        group: 'Pages',
      })
    }
  }

  for (const c of nearColors(roots)) {
    add({
      nodeId: c.nodeId,
      nodeName: c.nodeName,
      message: `${c.a} and ${c.b} look the same (${c.a} in ${c.count} layer${c.count === 1 ? '' : 's'}). Same color?`,
      severity: 'hint',
      group: 'Colors',
    })
  }

  return issues.sort((x, y) => RANK[x.severity] - RANK[y.severity])
}

// The page (or overlay) each layer is on, by the layer's id. Read before generating, which moves layers around.
export function layerPages(doc: IRDocument): Map<string, string> {
  const pages = new Map<string, string>()
  for (const p of doc.pages) walk(p.root, (n) => pages.set(n.id, p.title))
  for (const o of doc.overlays ?? []) walk(o.root, (n) => pages.set(n.id, o.root.name))
  return pages
}

const MAX_SAVED = 2000 // the site takes no more

// What My projects lists for an export: the panel's errors and warnings, without its hints, and then
// what only the export itself ran into (a missing image, say).
export function savedWarnings(issues: Issue[], generated: IRWarning[], pages: Map<string, string>): SaveMeta['warnings'] {
  const found = issues.filter((i) => i.severity !== 'hint')
  // A font is reported once per family, so its layer may differ.
  const known = (w: IRWarning) => found.some((i) => i.message === w.message && (i.nodeId === w.nodeId || i.group === 'Fonts'))
  const rest = generated.filter((w) => !known(w)).map((w) => ({ ...w, group: FROM_CATEGORY[w.category ?? 'unsupported'].group }))
  return [...found, ...rest]
    .slice(0, MAX_SAVED)
    .map(({ group, message, nodeId, nodeName }) => ({ group, message, layer: nodeName, page: pages.get(nodeId) }))
}
