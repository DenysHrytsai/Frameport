// IR -> files of a Nuxt project. Pure: assets arrive as ready URLs.

import { fontSource, fontWarning } from '../fonts.ts'
import { childNodes, type IRBox, type IRDocument, type IRNode, type IROverlay, type IRPage, type IRWarning } from '../ir.ts'
import {
  attachNarrowShell,
  type Base,
  crossLinks,
  detectShell,
  nameGroups,
  renderApp,
  renderComponent,
  renderLayout,
  renderOverlay,
  renderPage,
  renumberGroups,
  type Shell,
  shareSections,
} from './files.ts'
import { bodyFont, type FontUsage, fontSubsets, guessLang, isSymbol, projectFiles } from './project.ts'
import { pairPages, type ResponsivePage, widest } from './responsive.ts'
import { springTheme } from './spring.ts'
import { fontToken } from './tailwind.ts'
import { nameTokens, type ThemeColor } from './tokens.ts'
import type { Registry } from './vue.ts'

export { usedPages } from './responsive.ts'

const hasText = (n: IRNode): boolean => n.kind === 'text' || childNodes(n).some(hasText)
const textOf = (n: IRNode): string => (n.kind === 'text' ? n.spans.map((s) => s.text).join('') : childNodes(n).map(textOf).join(' '))

// A page frame without auto layout whose content blocks span its width and sit one under another
// (header, content, footer placed by hand) is a column. Kept absolute, the blocks would keep
// their designed heights and overlap as soon as text wraps differently in the browser.
// Layers without text (background glows, shapes) are decoration: they stay where they were drawn.
// Gaps between the blocks become spacers, so the page looks as designed.
export function stackPage(page: IRBox): IRBox {
  if (page.layout || !page.children.length) return page
  // Full width, or centered in the page and most of its width (sections inside page margins).
  const centered = (n: IRNode) => n.width >= page.width * 0.75 && Math.abs(n.x - (page.width - n.x - n.width)) <= 2
  const spans = (n: IRNode) => (n.x <= 2 && n.x + n.width >= page.width - 2) || centered(n)
  const root = headerRow(page, spans)
  const overlaps = (a: IRNode, b: IRNode) => a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
  const withText = root.children.filter((n) => hasText(n) && spans(n))
  // A full-width layer without text (a row of logos) is a block too, unless it lies under the text blocks.
  const isBlock = (n: IRNode) => spans(n) && (hasText(n) || !withText.some((t) => overlaps(n, t)))
  // Text outside full-width blocks: a real composition (a hero drawn freely), left as designed.
  if (root.children.some((n) => hasText(n) && !spans(n))) return root
  const blocks = root.children.filter(isBlock).sort((a, b) => a.y - b.y)
  if (!blocks.length || blocks.some((b, i) => i > 0 && b.y < blocks[i - 1].y + blocks[i - 1].height - 1)) return root

  // Each block in flow, with a spacer for the gap above it.
  let bottom = 0
  const flow = blocks.map((b): IRNode[] => {
    const gap = b.y - bottom > 1 ? [spacer(`${b.id}:gap`, bottom, b.y - bottom, root.width)] : []
    bottom = b.y + b.height
    return [...gap, { ...b, x: 0, absolute: false }]
  })
  // Layer order is kept (it's the paint order); the blocks' slots take the blocks top to bottom.
  let next = 0
  const children = root.children.flatMap((n) => (isBlock(n) ? flow[next++] : [n]))
  const align = blocks.some((b) => b.width < root.width - 4) ? 'center' : 'start'
  return { ...root, children, layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align } }
}

// A header drawn as loose layers (a logo here, a menu icon there) above the first section: one
// full-width row holding them where they are, so the sections below can still stack.
function headerRow(root: IRBox, spans: (n: IRNode) => boolean): IRBox {
  const tops = root.children.filter((n) => spans(n) && hasText(n)).map((n) => n.y)
  if (!tops.length) return root
  const first = Math.min(...tops)
  const band = root.children.filter((n) => !spans(n) && n.y + n.height <= first + 1)
  const height = Math.max(0, ...band.map((n) => n.y + n.height))
  // ponytail: a header is a logo and a menu (or buttons) in a thin strip at the top; a lone title
  // drawn freely is not. Taller strips stay a free composition.
  if (band.length < 2 || !band.some(hasText) || height > 160) return root
  const row: IRBox = {
    kind: 'box',
    id: `${root.id}:header`,
    name: 'Header',
    x: 0,
    y: 0,
    width: root.width,
    height,
    sizing: { h: 'fixed', v: 'fixed' },
    absolute: true,
    style: {},
    children: band,
  }
  const at = root.children.indexOf(band[0])
  return { ...root, children: root.children.flatMap((n, i) => (i === at ? [row] : band.includes(n) ? [] : [n])) }
}

function spacer(id: string, y: number, height: number, width: number): IRBox {
  return {
    kind: 'box',
    id,
    name: 'Spacer',
    x: 0,
    y,
    width,
    height: Math.round(height * 100) / 100,
    sizing: { h: 'fixed', v: 'fixed' },
    absolute: false,
    style: {},
    children: [],
  }
}

// A page frame holding just one frame of its own size (a copy wrapped to carry prototype links, a
// "Page" frame around everything): the inner frame is the page. Its look and layout win, the outer
// frame keeps what the inner one doesn't set. Unwrapped, its sections are found as the page's own.
export function unwrapFrame(root: IRBox): IRBox {
  const [only] = root.children
  if (root.children.length !== 1 || only.kind !== 'box' || only.link || only.role || only.timer || only.hover || only.press) return root
  if (Math.abs(only.x) > 1 || Math.abs(only.y) > 1 || Math.abs(only.width - root.width) > 1 || only.height < root.height - 1) return root
  return unwrapFrame({ ...root, children: only.children, layout: only.layout, style: { ...root.style, ...only.style } })
}

// A plain full-width column wrapping the page's sections ("Body", "Main") is dropped: its
// sections become the page's own. Otherwise one design's "Body" can't be matched with another
// design that has the same sections directly in the page, and it ends up one huge component.
export function unwrapBody(root: IRBox): IRBox {
  const l = root.layout
  if (l?.direction !== 'col') return root
  const flow = root.children.filter((c) => !c.absolute)
  const plain = (n: IRNode): n is IRBox =>
    n.kind === 'box' &&
    n.layout?.direction === 'col' &&
    !n.absolute &&
    !n.link &&
    !n.role &&
    !n.style.fills?.length &&
    !n.style.border &&
    !n.style.shadows?.length &&
    !n.style.clip &&
    n.layout.padding.every((p) => p === 0) &&
    Math.abs(n.width - root.width) <= 1 &&
    // It wraps sections (blocks), not the texts and images of one section.
    n.children.filter((c) => !c.absolute).length >= 2 &&
    n.children.every((c) => c.absolute || c.kind === 'box' || c.kind === 'switch') &&
    (flow.length === 1 || n.layout.gap === l.gap)
  const wrapper = flow.find(plain)
  if (!wrapper) return root
  const children = root.children.flatMap((c) => (c === wrapper ? wrapper.children : [c]))
  // The only block: the page takes over its spacing too.
  const layout = flow.length === 1 ? { ...l, gap: wrapper.layout!.gap } : l
  return unwrapBody({ ...root, children, layout })
}

// The tree with f applied to every node, children first.
function mapTree(n: IRNode, f: (n: IRNode) => IRNode): IRNode {
  if (n.kind === 'box') return f({ ...n, children: n.children.map((c) => mapTree(c, f)) })
  if (n.kind === 'switch') return f({ ...n, states: n.states.map((s) => mapTree(s, f) as IRBox) })
  return f(n)
}

const layerKey = (name: string) => (name.split('/').pop() ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

// "scroll:Features" (notation): a link to the layer named "Features" on a page. Figma's own
// "Scroll to" only reaches layers of the same frame; this works from overlays and other pages too.
export function linkScrollNotation(pages: IRPage[], overlays: IROverlay[], warnings: IRWarning[]) {
  const targets = new Map<string, string>() // layer name -> node id (the first one found)
  const index = (n: IRNode) => {
    if (!targets.has(layerKey(n.name))) targets.set(layerKey(n.name), n.id)
    childNodes(n).forEach(index)
  }
  pages.forEach((p) => index(p.root))
  const link = (n: IRNode): IRNode => {
    if (n.role?.type !== 'scroll') return n
    const target = targets.get(layerKey(n.role.target))
    if (!target)
      warnings.push({
        nodeId: n.id,
        nodeName: n.name,
        message: `No layer named "${n.role.target}" on the pages to scroll to.`,
        category: 'notation',
      })
    return { ...n, role: undefined, link: target ? { type: 'scroll', target } : n.link }
  }
  return {
    pages: pages.map((p) => ({ ...p, root: mapTree(p.root, link) as IRBox })),
    overlays: overlays.map((o) => ({ ...o, root: mapTree(o.root, link) as IRBox })),
  }
}

// A section drawn across the whole page is full width, even when its frame hugs its content
// (a footer hugging its 1440px inner block): "hug" would keep it at the design width on wider screens.
function fullWidthSections(root: IRBox): IRBox {
  const full = (n: IRNode) => !n.absolute && n.kind === 'box' && n.sizing.h === 'hug' && Math.abs(n.width - root.width) <= 1
  return { ...root, children: root.children.map((n) => (full(n) ? { ...n, sizing: { ...n.sizing, h: 'fixed' } } : n)) }
}

// app/utils/scrollToSection.ts of a project with "Scroll to" links (Nuxt auto-imports it).
const SCROLL_HELPER = [
  "import type { Router } from 'vue-router'",
  '',
  '// Scrolls smoothly to a section, as the prototype does, leaving the address as it is.',
  '// A section on another page: that page opens first.',
  'export async function scrollToSection(router: Router, id: string, page?: string) {',
  '  if (page && router.currentRoute.value.path !== page) await router.push(page)',
  '  // The page may still be rendering: wait a few frames for the section to appear.',
  '  for (let i = 0; i < 30 && !document.getElementById(id); i++) await new Promise((r) => requestAnimationFrame(r))',
  "  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })",
  '}',
  '',
].join('\n')

// app/utils/setScheme.ts of a project with "Set variable mode" buttons: the page takes the other
// colors (main.css, [data-scheme]) and keeps them across pages, like the prototype.
const SCHEME_HELPER = [
  "export function setScheme(scheme: 'light' | 'dark') {",
  '  document.documentElement.dataset.scheme = scheme',
  '}',
  '',
].join('\n')

// Page frames as pages render them: full width whatever their Figma sizing (a frame that hugs
// its content must not pass "hug" on to its sections), stacked when placed by hand, without a
// plain wrapper around the sections.
const asPage = (p: IRPage): IRPage => ({
  ...p,
  root: headerFirst(fullWidthSections(unwrapBody(stackPage(unwrapFrame({ ...p.root, sizing: { ...p.root.sizing, h: 'fixed' } }))))),
})

// A header pinned to the top of the screen ("Fix position when scrolling") is listed last by
// Figma; first, it is found as the header the pages share (layout). It stays fixed: order
// doesn't change where it's drawn.
export function headerFirst(root: IRBox): IRBox {
  const pinned = root.children.findIndex((c) => c.fixed && c.absolute && Math.abs(c.y) <= 1 && c.x <= 1 && c.x + c.width >= root.width - 1)
  if (pinned <= 0) return root
  const children = [...root.children]
  children.unshift(...children.splice(pinned, 1))
  return { ...root, children }
}

// The tallest header that stays on screen ("Fix position when scrolling", first block of a page).
function stickyHeader(pages: ResponsivePage[]): number {
  const heights = pages.flatMap((p) =>
    p.designs.flatMap((d) => {
      // The first block in the flow, or a layer pinned at the very top (Figma's Fixed in auto layout).
      const first = d.root.children.find((c) => !c.absolute)
      const pinned = d.root.children.filter((c) => c.fixed && (c === first || (c.absolute && Math.abs(c.y) <= 1)))
      return pinned.map((c) => Math.round(c.height))
    }),
  )
  return heights.length ? Math.max(...heights) : 0
}

export function pageFile(route: string): string {
  return `app/pages/${route === '/' ? 'index' : route.slice(1)}.vue`
}

export function collectFonts(roots: IRNode[]): FontUsage[] {
  const fonts = new Map<string, FontUsage>()
  const walk = (n: IRNode) => {
    childNodes(n).forEach(walk)
    if (n.kind !== 'text') return
    for (const span of n.spans) {
      const { style } = span
      const f = fonts.get(style.family) ?? {
        family: style.family,
        weights: new Set<number>(),
        italicWeights: new Set<number>(),
        layer: { id: n.id, name: n.name },
        uses: 0,
      }
      f.uses++
      const symbols = [...span.text].filter(isSymbol)
      if (symbols.length) f.symbols = [...new Set([...(f.symbols ?? ''), ...symbols])].sort().join('')
      const subsets = fontSubsets(span.text)
      if (subsets.length) f.subsets = new Set([...(f.subsets ?? []), ...subsets])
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
  base.sections = new Map()
  for (const page of pages) files[pageFile(page.route)] = renderPage(page, shell, base, files)
  shareSections(files, base.sections)
  for (const o of overlays) files[`app/components/overlays/${o.name}.vue`] = renderOverlay(o, base)
  return files
}

// Images whose top is on the first screen of their design load at once; the rest load lazily.
// ponytail: a fixed 900px fold (frames are whole pages, the screen height isn't in the design).
const FOLD = 900
export function firstScreen(roots: IRBox[]): Set<string> {
  const ids = new Set<string>()
  const walk = (n: IRNode, top: number) => {
    const y = top + n.y
    if (y >= FOLD) return
    if (n.kind === 'image') ids.add(n.id)
    childNodes(n).forEach((c) => walk(c, y))
  }
  for (const r of roots) childNodes(r).forEach((c) => walk(c, 0))
  return ids
}

// The team's components, one per line: "Button = UButton" (Figma component = component in code).
export function parseComponentMap(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of text.split('\n')) {
    const [figma, tag] = line.split('=').map((s) => s.trim())
    if (figma && tag && /^[A-Za-z][\w.-]*$/.test(tag)) out[figma] = tag
  }
  return out
}

// own: Figma component name -> the team's component its instances become (parseComponentMap).
export function generateProject(
  doc: IRDocument,
  assets: Record<string, string>,
  name: string,
  own: Record<string, string> = {},
): { files: Record<string, string>; warnings: IRWarning[] } {
  // One page per route; with several designs (mobile, tablet, desktop) it's responsive.
  const warnings: IRWarning[] = [...doc.warnings]
  // Colors and text styles from Figma variables and styles get their names (bg-primary, text-heading-h2),
  // defined once in @theme.
  const { doc: named, colors, textStyles } = nameTokens(doc)
  const linked = linkScrollNotation(named.pages.map(asPage), named.overlays ?? [], warnings)
  const pages = pairPages(linked.pages)
  const overlays = linked.overlays
  // Header/footer are looked for in the wide designs; the narrow ones are matched to them.
  const shell = detectShell(pages.map(widest), assets)
  if (shell) attachNarrowShell(shell, pages, assets)
  const roots = [...pages.flatMap((p) => p.designs.map((d) => d.root)), ...overlays.map((o) => o.root)]
  const eager = firstScreen(pages.flatMap((p) => p.designs.map((d) => d.root)))
  const links = crossLinks(pages, overlays)
  const fonts = collectFonts(roots)
  const body = bodyFont(fonts)
  const bodyToken = body && fontToken(body.family)

  // Two passes over the same files: first count repeated blocks, then render with components.
  const registry: Registry = { mode: 'collect', groups: new Map(), parentOf: new Map(), lists: new Set() }
  renderFiles(pages, overlays, shell, { assets, warnings: [], registry, links, bodyFont: bodyToken, eager, own })
  nameGroups(registry)
  registry.mode = 'render'

  for (const f of fonts) {
    if (fontSource(f.family) === 'files' && f.layer)
      warnings.push({ nodeId: f.layer.id, nodeName: f.layer.name, message: fontWarning(f.family) })
  }
  const code = renderFiles(pages, overlays, shell, { assets, warnings, registry, links, bodyFont: bodyToken, eager, own })
  renumberGroups(registry, code)
  for (const g of registry.groups.values()) {
    if (g.used) code[`app/components/ui/${g.name}.vue`] = renderComponent(g)
  }
  const bgImages = [...new Set(Object.values(code).flatMap((c) => c.match(/\/_ipx\/[^)\]\s,]+/g) ?? []))].sort()
  // Like the prototype: the colors as drawn; another mode only through a "Set variable mode" button.
  const schemeButton = Object.values(code).some((c) => c.includes('setScheme('))
  const files: Record<string, string> = {
    ...projectFiles(
      name,
      fonts,
      stickyHeader(pages),
      schemeButton ? colors : colors.map(([n, v]): ThemeColor => [n, v]),
      textStyles,
      springTheme(roots, overlays),
      bgImages,
      guessLang(roots.map(textOf).join(' ')),
      named.pages.some((p) => p.transition),
    ),
    ...(links.targets.size ? { 'app/utils/scrollToSection.ts': SCROLL_HELPER } : {}),
    ...(schemeButton ? { 'app/utils/setScheme.ts': SCHEME_HELPER } : {}),
    ...code,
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
