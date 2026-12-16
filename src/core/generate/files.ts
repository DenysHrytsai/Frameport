// Assembles Vue files: pages, sections, the shared layout, overlays, app.vue, UI components. Pure.

import { childNodes, type IRAnimation, type IRBox, type IRLink, type IRNode, type IROverlay, type IRPage, type IRWarning } from '../ir.ts'
import { isDefaultName, nameSegments } from '../pages.ts'
import { pascal, slugify } from '../slug.ts'
import { type Attrs, attrs, escapeJs, INDENT } from './markup.ts'
import { alignAll, hiddenClasses, mergeChain, type ResponsivePage, widest } from './responsive.ts'
import { clips, colorValue, easeClass, nodeClasses, sp } from './tailwind.ts'
import {
  addTimer,
  anchorsFor,
  componentTag,
  fillTemplate,
  finalizeGroup,
  type Group,
  hasBigHeadings,
  headingLevels,
  largestText,
  type NodeOptions,
  type Registry,
  type RenderContext,
  renderNode,
  renderVariants,
} from './vue.ts'

export interface Base {
  assets: Record<string, string>
  warnings: IRWarning[]
  registry: Registry
  links: Links
  bodyFont?: string // font token of the page text (most texts use it)
  eager?: Set<string> // images on the first screen of their page (the rest load lazily)
  sections?: Map<string, string> // section file -> its name without the page ("AboutInstagram" -> "Instagram")
  own?: Record<string, string> // Figma component name -> the team's component (parseComponentMap)
}

// Links that cross files: scroll targets (from any page or overlay) and where overlays can be opened.
export interface Links {
  targets: Set<string> // node ids something scrolls to
  anchors: Map<string, { id: string; route: string }> // node id -> its element id and page
  overlayHidden: Map<string, string[]> // overlay name -> classes hiding it where nothing opens it
  merged: Map<string, string[]> // layers merged across designs (filled by the first rendering pass)
}

const STANDARD_BPS = ['', 'sm', 'md', 'lg', 'xl', '2xl']

export function crossLinks(pages: ResponsivePage[], overlays: IROverlay[]): Links {
  const targets = new Set<string>()
  const opens = new Map<string, Set<number>>() // overlay -> standard breakpoint slots where a trigger shows
  const fromOverlays = new Set<string>()
  const walk = (n: IRNode, onLink: (l: IRLink) => void) => {
    if (n.link) onLink(n.link)
    if (n.kind === 'text') for (const s of n.spans) if (s.style.link) onLink(s.style.link)
    childNodes(n).forEach((c) => walk(c, onLink))
  }
  for (const rp of pages) {
    rp.designs.forEach((d, i) => {
      // The widths this design is shown at, as slots of the standard breakpoints.
      const from = STANDARD_BPS.indexOf(rp.bps[i])
      const to = i + 1 < rp.bps.length ? STANDARD_BPS.indexOf(rp.bps[i + 1]) : STANDARD_BPS.length
      walk(d.root, (l) => {
        if (l.type === 'scroll') targets.add(l.target)
        if (l.type !== 'overlay') return
        const slots = opens.get(l.overlay) ?? new Set()
        for (let k = from; k < to; k++) slots.add(k)
        opens.set(l.overlay, slots)
      })
    })
  }
  for (const o of overlays)
    walk(o.root, (l) => {
      if (l.type === 'scroll') targets.add(l.target)
      if (l.type === 'overlay') fromOverlays.add(l.overlay)
    })

  const anchors = new Map<string, { id: string; route: string }>()
  for (const rp of pages)
    for (const d of rp.designs) for (const [node, id] of anchorsFor(d.root, targets)) anchors.set(node, { id, route: rp.route })

  // A menu opened by a mobile-only burger stays hidden on desktop, even if left open while resizing.
  const overlayHidden = new Map<string, string[]>()
  for (const [name, slots] of opens) {
    if (fromOverlays.has(name)) continue
    overlayHidden.set(
      name,
      hiddenClasses(
        STANDARD_BPS.map((_, k) => slots.has(k)),
        STANDARD_BPS,
      ),
    )
  }
  return { targets, anchors, overlayHidden, merged: new Map() }
}

// Header/footer shared by pages: moved into app/layouts/default.vue.
export interface Shell {
  root: IRBox // a page root that uses the layout (its background and parent context)
  header?: IRNode
  footer?: IRNode
  pageIds: Set<string> // pages that use the layout; the rest get `layout: false`
  shownOn: Map<string, string[]> // node id -> routes: layers drawn on some of those pages only
  taken: Set<IRNode> // narrow designs' own header/footer blocks, now in the layout (attachNarrowShell)
  // Responsive: the parts in every design of that page, narrow to wide (attachNarrowShell).
  designs?: { root: IRBox; header?: IRNode; footer?: IRNode }[]
  bps?: string[]
}

const OVERLAY_STATE = "const overlay = useState<string | null>('overlay', () => null)"

// ---------- layout detection ----------

// Same design = same IR, ignoring node ids, variant switch keys (numbered per instance: the same
// announcement bar in two headers), the block's own position and where its assets came from
// (identical logos in two frames are different nodes, same file; a missing asset is the same
// placeholder whatever its node).
const sameDesign = (assets: Record<string, string>) => (k: string, v: unknown) =>
  k === 'id' || k === 'key' ? undefined : k === 'asset' ? (assets[v as string] ?? '') : v

function signature(n: IRNode, assets: Record<string, string>): string {
  return JSON.stringify({ ...n, x: 0, y: 0 }, sameDesign(assets))
}

// A layer's own design, without its children; at the top of a block without its position.
// "Clip content" counts only where it cuts something (it's on by default on new frames).
// `link: false`: without its link.
function shape(n: IRNode, assets: Record<string, string>, top: boolean, link = true): string {
  const { children: _, link: to, ...own } = n as IRBox
  const style = { ...own.style, clip: clips(n) }
  return JSON.stringify({ ...own, style, ...(top ? { x: 0, y: 0 } : {}), link: link ? to : undefined }, sameDesign(assets))
}

type Mark = { node: IRNode; routes: string[]; changed: boolean }

// The same block on another page (route), where it may have a layer or two more or fewer (an
// "active" underline under the current menu item): their union, and the layers drawn on some
// pages only. `before`: the routes already united; `shown`: the layers so far on some only.
function unite(
  u: IRNode,
  h: IRNode,
  route: string,
  before: string[],
  shown: Map<IRNode, string[]>,
  assets: Record<string, string>,
  top = false,
): { node: IRNode; marks: Mark[] } | null {
  // Designers drop the link to the page itself (the logo on the home page, the cart on the cart
  // page): a layer with no link there is the one that links to that page from the others.
  const toPage = (n: IRNode, routes: string[]) => n.link?.type === 'page' && routes.includes(n.link.route)
  const selfLink = (!u.link && toPage(h, before)) || (!h.link && toPage(u, [route]))
  if (shape(u, assets, top, !selfLink) !== shape(h, assets, top, !selfLink)) return null
  let node = !u.link && h.link ? { ...u, link: h.link } : u
  const marks: Mark[] = []
  if (u.kind === 'box' && h.kind === 'box') {
    const kids: IRNode[] = []
    const [uc, hc] = [u.children, h.children]
    const pair = (a: IRNode, b: IRNode) => unite(a, b, route, before, shown, assets)
    let i = 0
    let j = 0
    while (i < uc.length || j < hc.length) {
      const m = i < uc.length && j < hc.length ? pair(uc[i], hc[j]) : null
      if (m) {
        kids.push(m.node)
        marks.push(...m.marks)
        i++
        j++
      } else if (j < hc.length && !uc.slice(i).some((c) => pair(c, hc[j]))) {
        kids.push(hc[j]) // only this page has it
        marks.push({ node: hc[j], routes: [route], changed: true })
        j++
      } else {
        kids.push(uc[i]) // this page doesn't have it
        if (!shown.has(uc[i])) marks.push({ node: uc[i], routes: before, changed: true })
        i++
      }
    }
    if (kids.some((k, n) => k !== uc[n]) || kids.length !== uc.length) node = { ...node, children: kids } as IRBox
  }
  const was = shown.get(u)
  if (was) marks.push({ node, routes: [...was, route], changed: false })
  return { node, marks }
}

// The block at one end of the pages (header: 0, footer: -1) that most of them share, give or take
// two layers per page.
function sharedBlock(pages: IRPage[], at: number, assets: Record<string, string>) {
  const pick = (p: IRPage) => {
    const n = p.root.children.at(at)
    return n && (!n.absolute || (at === 0 && n.fixed)) ? n : undefined // (a pinned header: headerFirst)
  }
  // The most common exact version first: the others are compared with it.
  const sigs = pages.map((p) => {
    const n = pick(p)
    return n ? signature(n, assets) : ''
  })
  const count = (sig: string) => sigs.filter((s) => s === sig).length
  const order = pages.map((p, k) => ({ p, sig: sigs[k] })).sort((a, b) => count(b.sig) - count(a.sig))

  let node: IRNode | undefined
  const shown = new Map<IRNode, string[]>()
  const using: IRPage[] = []
  for (const { p } of order) {
    const h = pick(p)
    if (!h) continue
    if (!node) node = h
    else {
      const m = unite(
        node,
        h,
        p.route,
        using.map((q) => q.route),
        shown,
        assets,
        true,
      )
      if (!m || m.marks.filter((k) => k.changed).length > 2) continue
      node = m.node
      for (const k of m.marks) shown.set(k.node, k.routes)
    }
    using.push(p)
  }
  return node ? { node, using, shown } : null
}

// The first and last blocks of the pages, when at least two pages share them.
export function detectShell(pages: IRPage[], assets: Record<string, string>): Shell | null {
  const stacked = pages.filter((p) => p.root.layout?.direction === 'col' && p.root.children.length >= 2)
  const h = sharedBlock(stacked, 0, assets)
  const f = sharedBlock(stacked, -1, assets)
  const both = h && f ? stacked.filter((p) => h.using.includes(p) && f.using.includes(p)) : []

  // Header and footer often differ in reach: take the parts that cover the most pages.
  const options = [
    { header: true, footer: true, using: both },
    { header: false, footer: true, using: f?.using ?? [] },
    { header: true, footer: false, using: h?.using ?? [] },
  ]
  const best = options.reduce((a, b) => (b.using.length > a.using.length ? b : a))
  // (A block on one page only isn't shared.)
  if (best.using.length < 2) return null
  // United again over just these pages: layers only the others have don't belong.
  const header = best.header ? sharedBlock(best.using, 0, assets) : null
  const footer = best.footer ? sharedBlock(best.using, -1, assets) : null
  const routes = new Set(best.using.map((p) => p.route))
  const shownOn = new Map<string, string[]>()
  for (const part of [header, footer]) {
    for (const [n, r] of part?.shown ?? [])
      if (r.length < routes.size)
        shownOn.set(
          n.id,
          r.filter((x) => routes.has(x)),
        )
  }
  return {
    root: (header ?? footer)!.using[0].root,
    header: header?.node,
    footer: footer?.node,
    pageIds: new Set(best.using.map((p) => p.id)),
    shownOn,
    taken: new Set(),
  }
}

// ---------- shared helpers ----------

function context(base: Base, root: RenderContext['root'], page: IRNode | null, bps = ['']): RenderContext {
  const h1 = page ? largestText(page) : null
  const big = page ? hasBigHeadings(page, h1) : true
  return {
    bps,
    assets: base.assets,
    bodyFont: base.bodyFont,
    eager: base.eager,
    own: base.own,
    warnings: base.warnings,
    registry: base.registry,
    root,
    h1,
    bigHeadings: big,
    headings: page ? headingLevels(page, h1, big) : undefined,
    anchors: page ? anchorsFor(page, base.links.targets) : new Map(),
    pageAnchors: base.links.anchors,
    merged: base.links.merged,
    extra: new Map(),
    states: new Set(),
    usesOverlay: false,
    replace: new Map(),
  }
}

// The script of a file: the overlay state and the variant switches its template uses.
function scriptLines(ctx: RenderContext, extra: string[] = [], overlayDeclared = false): string[] {
  const lines = [...extra]
  if (ctx.usesOverlay && !overlayDeclared) lines.push(OVERLAY_STATE)
  lines.push(...[...ctx.states].sort().map((key) => `const ${key} = ref(0)`))
  lines.push(...(ctx.timers ?? []))
  return lines
}

function sfc(script: string[], template: string): string {
  const parts = script.length ? ['<script setup lang="ts">', ...script, '</script>', ''] : []
  return [...parts, '<template>', template, '</template>', ''].join('\n')
}

// A section drawn the same on several pages (a newsletter, brand logos) is one component,
// named without the page.
export function shareSections(files: Record<string, string>, short: Map<string, string>) {
  const path = (file: string) => `app/components/sections/${file}.vue`
  const groups = new Map<string, string[]>()
  for (const file of short.keys()) groups.set(files[path(file)], [...(groups.get(files[path(file)]) ?? []), file])
  const used = new Set(Object.keys(files).map((f) => /([^/]+)\.vue$/.exec(f)?.[1] ?? ''))
  for (const [content, same] of groups) {
    if (same.length < 2) continue
    same.forEach((f) => {
      delete files[path(f)]
      used.delete(f)
    })
    const name = uniqueName(short.get(same[0])!, used)
    files[path(name)] = content
    const tags = new Set(same.map((f) => `<${componentTag('Sections', f)} />`))
    const tag = `<${componentTag('Sections', name)} />`
    for (const [f, text] of Object.entries(files))
      if (f.startsWith('app/pages/')) files[f] = text.replace(/<Sections\w+ \/>/g, (t) => (tags.has(t) ? tag : t))
  }
}

function uniqueName(base: string, used: Set<string>): string {
  let name = base
  for (let n = 2; used.has(name); n++) name = `${base}${n}`
  used.add(name)
  return name
}

// Name parts that say something: no numbering ("02"), no names Figma made up ("Frame 12").
const meaningful = (name: string) => nameSegments(name).filter((s) => !/^\d+$/.test(s) && !isDefaultName(s))

// "02 / Hero — Music" on the Home page -> "HomeHeroMusic": the page, then the last segment without
// the page's own words ("Cart" on Cart -> "Cart", not "CartCart").
function sectionFile(page: string, name: string): string {
  const pageWords = new Set(slugify(page).split('-'))
  const segments = meaningful(name)
  const words = slugify(segments[segments.length - 1] ?? 'section')
    .split('-')
    .filter((w) => !pageWords.has(w))
  return pascal(`${page} ${words.join(' ')}`, 'Section')
}

// ---------- files ----------

// What search engines show under the page title: its longest text (a paragraph, as a rule),
// cut to 160 characters.
function description(root: IRNode): string | undefined {
  const texts: string[] = []
  const walk = (n: IRNode) => (n.kind === 'text' ? texts.push(n.spans.map((s) => s.text).join('')) : childNodes(n).forEach(walk))
  walk(root)
  const text = texts
    .reduce((a, t) => (t.length > a.length ? t : a), '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= 160) return text || undefined
  const cut = text.lastIndexOf(' ', 159)
  return `${text.slice(0, cut > 0 ? cut : 159)}…`
}

// A page: all its designs (mobile, tablet, desktop…), merged into one responsive page (responsive.ts).
export function renderPage(rp: ResponsivePage, shell: Shell | null, base: Base, files: Record<string, string>): string {
  const page = rp.designs[0]
  const wide = widest(rp)
  const inLayout = !!shell?.pageIds.has(wide.id)
  const strip = (root: IRBox) => {
    const all = root.children
    return inLayout ? all.slice(shell!.header ? 1 : 0, shell!.footer ? all.length - 1 : all.length) : all
  }

  // Top-level blocks of all designs, paired. Blocks that moved into the layout (found in the
  // widest design) go, together with their counterparts in the narrower designs.
  const kept = new Set(strip(wide.root))
  const last = rp.designs.length - 1
  const rows = alignAll(
    rp.designs.map((d) => d.root.children),
    base.assets,
  ).filter((row) => !(row[last] && !kept.has(row[last])) && !(inLayout && !row[last] && row.some((n) => n && shell!.taken.has(n))))
  const roots: IRBox[] = rp.designs.map((d, i) => {
    const children = rows.flatMap((r) => (r[i] ? [r[i]!] : []))
    const l = d.root.layout
    if (!l) {
      // A hand-placed page drawn with its footer: it ends where the footer (now in the layout) began.
      const below = d.root.children.filter((n) => !children.includes(n) && n.y + n.height >= d.root.height - 1)
      return { ...d.root, children, height: Math.min(d.root.height, ...below.map((n) => n.y)) }
    }
    if (l.direction !== 'col' || !children.length) return { ...d.root, children }
    // The gap that kept a block moved into the layout away from the page stays, as padding.
    const gone = (n?: IRNode) => (n && !children.includes(n) ? l.gap : 0)
    const [t, r, b, lft] = l.padding
    const padding: typeof l.padding = [t + gone(d.root.children[0]), r, b + gone(d.root.children.at(-1)), lft]
    return { ...d.root, children, layout: { ...l, padding } }
  })

  const ctx = context(base, inLayout ? 'content' : 'page', page.root, rp.bps)
  for (const d of rp.designs.slice(1))
    for (const [id, anchor] of anchorsFor(d.root, base.links.targets)) if (!ctx.anchors.has(id)) ctx.anchors.set(id, anchor)

  const renderRow = (row: (IRNode | undefined)[], depth: number, c: RenderContext, opts: NodeOptions) =>
    renderVariants(
      row.map((n, i) => (n ? { node: n, parent: roots[i], parentBleed: true, i } : undefined)),
      depth,
      c,
      false,
      opts,
    )

  // Every top-level block with content becomes a section component. One flat folder:
  // Nuxt drops repeated words between nested folders and file names (Catalog/CatalogIntro.vue
  // -> <SectionsCatalogIntro>), which would make tag names hard to predict.
  const used = new Set<string>()
  const lines = rows.map((row) => {
    // (A team component is theirs, not a section.)
    const isSection = row.some((n) => n?.kind === 'box' && n.children.length && !(n.component && base.own?.[n.component]))
    if (!isSection) return renderRow(row, 2, ctx, {})
    const named = [...row].reverse().find(Boolean)!
    const file = uniqueName(sectionFile(page.title, named.name), used)
    const sctx = context(base, ctx.root, page.root, rp.bps)
    sctx.anchors = ctx.anchors
    const body = renderRow(row, 1, sctx, { tag: 'section', fileRoot: true })
    files[`app/components/sections/${file}.vue`] = sfc(scriptLines(sctx), body)
    base.sections?.set(file, sectionFile('', named.name))
    return `${INDENT.repeat(2)}<${componentTag('Sections', file)} />`
  })

  const rootCls = mergeChain(roots.map((r, i) => ({ cls: nodeClasses(r, null, ctx).cls, bp: rp.bps[i] })))
  const open = `${INDENT}<div${attrs({ cls: rootCls })}`
  const template = lines.length ? [`${open}>`, ...lines, `${INDENT}</div>`].join('\n') : `${open} />`
  const transition = rp.designs.find((d) => d.transition)?.transition
  const pageMeta = [...(shell && !inLayout ? ['layout: false'] : []), ...(transition ? [pageTransition(transition)] : [])]
  const meta = pageMeta.length ? [`definePageMeta({ ${pageMeta.join(', ')} })`] : []
  // A splash screen: "After delay" on the frame itself.
  const timer = rp.designs.find((d) => d.root.timer)?.root.timer
  if (timer) addTimer(ctx, timer)
  const about = description(roots[0])
  const head = about
    ? `useHead({ title: ${JSON.stringify(page.title)}, meta: [{ name: 'description', content: ${JSON.stringify(about)} }] })`
    : `useHead({ title: ${JSON.stringify(page.title)} })`
  return sfc(scriptLines(ctx, [head, ...meta]), template)
}

// The prototype's transition into the page, as Nuxt's pageTransition (Vue <Transition> classes): as in
// Figma, the new page fades or moves in over the old one, which stays where it is until it's covered.
// While it comes in, the new page is pinned to the screen, at its top.
// ponytail: Smart animate is a fade; going back plays the same entrance instead of reversing it.
function pageTransition(a: IRAnimation): string {
  const shift = { left: '-translate-x-full', right: 'translate-x-full', top: '-translate-y-full', bottom: 'translate-y-full' }
  const active = [
    'fixed! inset-0 z-50 overflow-hidden!', // (over the page root's own position and overflow)
    a.kind === 'fade' ? 'transition-opacity' : 'transition-transform',
    `duration-${a.duration}`,
    easeClass(a.easing),
  ]
  const from = a.kind === 'fade' ? 'opacity-0' : shift[a.from ?? 'right']
  return `pageTransition: { mode: 'default', duration: ${a.duration}, enterActiveClass: '${active.join(' ')}', enterFromClass: '${from}' }`
}

export function renderLayout(shell: Shell, base: Base): string {
  const designs = shell.designs ?? [{ root: shell.root, header: shell.header, footer: shell.footer }]
  const ctx = context(base, 'page', shell.root, shell.bps)
  ctx.h1 = null // headings belong to pages
  ctx.shownOn = shell.shownOn
  const bg = shell.root.style.fills?.[0]
  const wrapper = [
    'flex',
    'min-h-screen',
    'flex-col',
    'overflow-x-clip',
    ...(bg?.type === 'solid' ? [`bg-${colorValue(bg.color, bg.name)}`] : []),
  ]
  // The shell comes from the wide designs; its counterparts in the narrower designs are merged
  // in. Without a counterpart it's hidden at that width (those pages keep their own version).
  const part = (which: 'header' | 'footer') => {
    if (!shell[which]) return []
    const vs = designs.map((d, i) => {
      const node = d[which]
      // In the layout it comes before or after the page, in flow, wherever a hand-placed page had it.
      // (The layout is a column, whatever the page's own frame was.)
      if (!node) return undefined
      if (!node.absolute || node.fixed) return { node, parent: d.root, parentBleed: true, i }
      const column: IRBox = {
        ...d.root,
        layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
      }
      return { node: { ...node, absolute: false, x: 0, y: 0 }, parent: column, parentBleed: true, i }
    })
    return [renderVariants(vs, 2, ctx, false, { tag: which, fileRoot: true })]
  }
  const template = [
    `${INDENT}<div${attrs({ cls: wrapper })}>`,
    ...part('header'),
    `${INDENT.repeat(2)}<main class="flex flex-1 flex-col">`,
    `${INDENT.repeat(3)}<slot />`,
    `${INDENT.repeat(2)}</main>`,
    ...part('footer'),
    `${INDENT}</div>`,
  ].join('\n')
  return sfc(scriptLines(ctx), template)
}

// The shell's header and footer in the narrower designs: the layer paired with the wide one, or,
// where the wide one has none (a burger header instead of a menu bar), the block at the same end
// that all the layout's pages drawn at that width share.
// ponytail: a page whose narrow header is paired with another wide block keeps a copy of it.
export function attachNarrowShell(shell: Shell, pages: ResponsivePage[], assets: Record<string, string>) {
  const rp = pages.find((p) => widest(p).root === shell.root)
  if (!rp || rp.designs.length < 2) return
  const last = rp.designs.length - 1
  const rows = alignAll(
    rp.designs.map((d) => d.root.children),
    assets,
  )
  const using = pages.filter((p) => shell.pageIds.has(widest(p).id))
  const routes = new Set(using.map((p) => p.route))
  const kids = shell.root.children
  const part = (which: 'header' | 'footer', at: 0 | -1) => {
    const row = shell[which] && rows.find((r) => r[last] === kids.at(at))
    return rp.designs.map((d, i) => {
      if (!row) return undefined
      if (i === last) return shell[which]
      if (row[i]) return row[i]
      const own = d.root.children.at(at)
      if (!own || rows.find((r) => r[i] === own)?.[last]) return undefined
      const designs = using.flatMap((p) => p.designs.filter((x) => x.breakpoint === d.breakpoint))
      const shared = sharedBlock(designs, at, assets)
      if (shared?.using.length !== designs.length) return undefined
      for (const p of designs) shell.taken.add(p.root.children.at(at)!)
      // Pages with no design at this width show what most of the others do.
      const drawn = new Set(designs.map((p) => p.route))
      const rest = [...routes].filter((r) => !drawn.has(r))
      for (const [n, r] of shared.shown) shell.shownOn.set(n.id, r.length * 2 > designs.length ? [...r, ...rest] : r)
      return shared.node
    })
  }
  const header = part('header', 0)
  const footer = part('footer', -1)
  shell.designs = rp.designs.map((d, i) => ({ root: d.root, header: header[i], footer: footer[i] }))
  shell.bps = rp.bps
}

const POSITION: Record<IROverlay['position'], string[]> = {
  center: ['items-center', 'justify-center'],
  'top-left': ['items-start', 'justify-start'],
  'top-center': ['items-start', 'justify-center'],
  'top-right': ['items-start', 'justify-end'],
  'bottom-left': ['items-end', 'justify-start'],
  'bottom-center': ['items-end', 'justify-center'],
  'bottom-right': ['items-end', 'justify-end'],
  manual: ['items-start', 'justify-start'],
}

const SCREEN_HEIGHT = 568 // the shortest phone frame Figma offers (iPhone SE)

// An overlay: teleported to <body>, fixed over the page, closes on Esc (and on backdrop click if set).
export function renderOverlay(o: IROverlay, base: Base): string {
  const ctx = context(base, 'overlay', null)
  // "Manual": placed where the designer put it over the frame (a dropdown under the header).
  ctx.overlayFull = o.offset?.full
  // Pinned to a top or bottom edge and as tall as a phone screen: a drawer, as tall as any screen.
  ctx.overlayScreen = o.position !== 'center' && o.position !== 'manual' && o.root.sizing.v !== 'hug' && o.root.height >= SCREEN_HEIGHT
  const at = o.offset
    ? [...(o.offset.y > 0 ? [sp('mt', o.offset.y)] : []), ...(!o.offset.full && o.offset.x > 0 ? [sp('ml', o.offset.x)] : [])]
    : []
  const depth = o.animation ? 4 : 3 // inside <Transition> one level deeper
  const content = renderNode(o.root, null, depth, ctx, false, false, { fileRoot: true, cls: at.length ? at : undefined })
  if (o.root.timer) addTimer(ctx, o.root.timer, `overlay.value !== ${escapeJs(o.name)}`)
  const backdrop = ['absolute', 'inset-0', ...(o.backdrop ? [`bg-[${o.backdrop}]`] : [])]
  const script = [
    OVERLAY_STATE,
    'const close = () => { overlay.value = null }',
    "const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }",
    "onMounted(() => window.addEventListener('keydown', onKey))",
    "onBeforeUnmount(() => window.removeEventListener('keydown', onKey))",
  ]
  const dialog: Attrs = { role: 'dialog', 'aria-modal': 'true' }
  const cls = ['fixed', 'inset-0', 'z-50', 'flex', ...POSITION[o.position], ...(base.links.overlayHidden.get(o.name) ?? [])]
  const inner = [
    `${INDENT.repeat(depth)}<div${attrs({ cls: backdrop }, { 'aria-hidden': 'true', ...(o.closeOnOutside ? { '@click': 'close()' } : {}) })} />`,
    content,
  ]
  // Animated: always mounted (app.vue), shown by its own v-if inside a <Transition>, so closing
  // can play too. Instant: app.vue mounts it only while open.
  const body = o.animation
    ? [
        `${INDENT.repeat(2)}<Transition${attrs({ cls: [] }, transitionAttrs(o.animation))}>`,
        `${INDENT.repeat(3)}<div v-if="overlay === ${escapeJs(o.name)}"${attrs({ cls }, dialog)}>`,
        ...inner,
        `${INDENT.repeat(3)}</div>`,
        `${INDENT.repeat(2)}</Transition>`,
      ]
    : [`${INDENT.repeat(2)}<div${attrs({ cls }, dialog)}>`, ...inner, `${INDENT.repeat(2)}</div>`]
  const template = [`${INDENT}<Teleport to="body">`, ...body, `${INDENT}</Teleport>`].join('\n')
  return sfc(scriptLines(ctx, script, true), template)
}

// The prototype's overlay transition as Vue <Transition> classes. The backdrop (first child) fades;
// a "Move in" overlay slides its panel (last child) in from that side. Closing plays it backwards.
function transitionAttrs(a: NonNullable<IROverlay['animation']>): Attrs {
  const timing = [`duration-${a.duration}`, easeClass(a.easing)]
  // *:first: / *:last: (direct children): no characters a class attribute would escape.
  const backdrop = (c: string) => `*:first:${c}`
  const panel = (c: string) => `*:last:${c}`
  const shift = { left: '-translate-x-full', right: 'translate-x-full', top: '-translate-y-full', bottom: 'translate-y-full' }[
    a.from ?? 'bottom'
  ]
  const active =
    a.kind === 'fade'
      ? ['transition-opacity', ...timing]
      : [...['transition-opacity', ...timing].map(backdrop), ...['transition-transform', ...timing].map(panel)]
  const hidden = a.kind === 'fade' ? ['opacity-0'] : [backdrop('opacity-0'), panel(shift)]
  return {
    // The panel animates, not the element itself: Vue needs the length to know when closing ends.
    ':duration': String(a.duration),
    'enter-active-class': active.join(' '),
    'leave-active-class': active.join(' '),
    'enter-from-class': hidden.join(' '),
    'leave-to-class': hidden.join(' '),
  }
}

// app.vue: layouts + pages, and every overlay mounted once, driven by shared state.
export function renderApp(overlays: IROverlay[]): string {
  if (!overlays.length) return sfc([], `${INDENT}<NuxtLayout>\n${INDENT.repeat(2)}<NuxtPage />\n${INDENT}</NuxtLayout>`)
  const script = [
    OVERLAY_STATE,
    'const route = useRoute()',
    '// Navigating away closes any open overlay.',
    'watch(() => route.fullPath, () => { overlay.value = null })',
  ]
  const template = [
    `${INDENT}<NuxtLayout>`,
    `${INDENT.repeat(2)}<NuxtPage />`,
    `${INDENT}</NuxtLayout>`,
    // Animated overlays stay mounted and show themselves (so closing can animate too).
    ...overlays.map((o) => `${INDENT}<${componentTag('Overlays', o.name)}${o.animation ? '' : ` v-if="overlay === '${o.name}'"`} />`),
  ].join('\n')
  return sfc(script, template)
}

// ---------- UI components ----------

// "Product card / Blue" + "Product card / Red" -> "ProductCard": the common name prefix.
// Segments every list shares from the start.
function commonStart(lists: string[][]): string[] {
  const out: string[] = []
  for (let i = 0; lists.every((s) => s[i] !== undefined && s[i] === lists[0][i]); i++) out.push(lists[0][i])
  return out
}

// A component's name: what its copies are called (the Figma component, else the layer). Copies named
// after their own content ("Tops", "Bottoms") that sit side by side are items of their parent's list:
// "Chips" -> "Chip", "Category" -> "CategoryItem".
// A layer named after what it says ("До оформлення") names that copy, not the component: such
// segments don't count.
function groupName(nodes: IRNode[], parentOf: Registry['parentOf']): string {
  const n = nodes[0]
  // unnamed: a button when it's clickable, a card when it has a background or a border
  const fallback = n.kind === 'box' && n.link ? 'Button' : n.style.fills?.length || n.style.border ? 'Card' : 'Block'
  const said = (c: IRNode): string[] => (c.kind === 'text' ? [slugify(c.spans.map((s) => s.text).join(''))] : childNodes(c).flatMap(said))
  const segs = nodes.map((c) => {
    const texts = new Set(said(c))
    return meaningful((c.kind === 'box' && c.component) || c.name).filter((seg) => !texts.has(slugify(seg)))
  })
  const own = commonStart(segs)
  if (own.length) return pascal(own.join(' '), fallback)
  const parents = nodes.map((c) => parentOf.get(c))
  const list = parents.find((p, i) => p && parents.indexOf(p) !== i) // a parent holding two copies
  const up = commonStart(parents.map((p) => meaningful(p?.name ?? '')))
  const parent = list ? pascal((up.length ? up : meaningful(list.name)).join(' '), '') : ''
  if (!parent) return pascal(segs[0].at(-1) ?? '', fallback)
  const one = parent.replace(/ies$/, 'y').replace(/([^s])s$/, '$1')
  return one !== parent ? one : `${parent}Item`
}

// Blocks that occur at least twice become components; give them names and props.
export function nameGroups(registry: Registry) {
  const used = new Set<string>()
  for (const g of registry.groups.values()) {
    if (g.instances.length < 2) continue
    g.name = uniqueName(groupName(g.nodes, registry.parentOf), used)
    finalizeGroup(g)
  }
  markLists(registry)
}

// Blocks named before rendering but never drawn as components (copies merged into another width's)
// leave gaps in the numbering (Block, Block3, Block5): number the drawn ones again, in the code too.
export function renumberGroups(registry: Registry, code: Record<string, string>) {
  const used = new Set<string>()
  const tags = new Map<string, string>()
  for (const g of registry.groups.values()) {
    if (!g.used || !g.name) continue
    const name = uniqueName(groupName(g.nodes, registry.parentOf), used)
    if (name !== g.name) tags.set(componentTag('Ui', g.name), componentTag('Ui', name))
    g.name = name
  }
  if (!tags.size) return
  for (const [f, text] of Object.entries(code)) code[f] = text.replace(/(?<=<\/?)Ui\w+/g, (t) => tags.get(t) ?? t)
}

const MIN_LIST = 3 // two cards side by side are a pair, not a list

// Lists: a box whose children are all copies of one component (three or more, on some page) becomes a <ul>, and
// that component's root an <li>, when every copy of it sits in such a list. Not a page, overlay or
// section root (their tag is set), not linked copies (the link would have to sit inside the <li>).
function markLists(registry: Registry) {
  const { parentOf, lists } = registry
  const isRoot = (box: IRNode) => {
    const up = parentOf.get(box)
    return !up || !parentOf.get(up)
  }
  for (const g of registry.groups.values()) {
    if (!g.name || g.nodes.some((n) => n.link)) continue
    const parents = new Set(g.nodes.map((n) => parentOf.get(n)))
    const items = (p: IRBox) => p.children.filter((c) => !c.absolute)
    const listed = [...parents].every((p) => p && !p.link && !isRoot(p) && items(p).every((c) => g.nodes.includes(c)))
    // The same list may hold fewer items on another page.
    if (!listed || Math.max(...[...parents].map((p) => items(p!).length)) < MIN_LIST) continue
    g.listItem = true
    for (const p of parents) lists.add(p!)
  }
}

export function renderComponent(g: Group): string {
  const props = g.propNames!.filter((p): p is string => !!p)
  const script = props.length ? [`defineProps<{ ${props.map((p) => `${p}: string`).join('; ')} }>()`] : []
  return sfc(script, fillTemplate(g))
}
