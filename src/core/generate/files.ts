// Assembles Vue files: pages, sections, the shared layout, overlays, app.vue, UI components. Pure.

import { childNodes, type IRBox, type IRLink, type IRNode, type IROverlay, type IRPage, type IRWarning } from '../ir.ts'
import { nameSegments } from '../pages.ts'
import { pascal } from '../slug.ts'
import { type DataSpec, SLIDE_HELPER } from './lists.ts'
import { type Attrs, attrs, escapeJs, INDENT } from './markup.ts'
import { alignAll, hiddenClasses, mergeChain, type ResponsivePage, widest } from './responsive.ts'
import { colorValue, nodeClasses, sp } from './tailwind.ts'
import {
  anchorsFor,
  componentTag,
  fillTemplate,
  finalizeGroup,
  type Group,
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
  data: DataSpec
  links: Links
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
  // Responsive: the parts in every design of that page, narrow to wide (attachNarrowShell).
  designs?: { root: IRBox; header?: IRNode; footer?: IRNode }[]
  bps?: string[]
}

const OVERLAY_STATE = "const overlay = useState<string | null>('overlay', () => null)"

// ---------- layout detection ----------

// Same design = same IR, ignoring node ids, the block's own position and where its
// assets came from (identical logos in two frames are different nodes, same file).
function signature(n: IRNode, assets: Record<string, string>): string {
  return JSON.stringify({ ...n, x: 0, y: 0 }, (k, v) => (k === 'id' ? undefined : k === 'asset' ? (assets[v] ?? v) : v))
}

function mostCommon(sigs: (string | null)[]): string | null {
  const counts = new Map<string, number>()
  for (const s of sigs) if (s) counts.set(s, (counts.get(s) ?? 0) + 1)
  let best: string | null = null
  for (const [s, n] of counts) if (n >= 2 && (!best || n > counts.get(best)!)) best = s
  return best
}

// The first and last blocks of the pages, when at least two pages share them exactly.
export function detectShell(pages: IRPage[], assets: Record<string, string>): Shell | null {
  const stacked = pages.filter((p) => p.root.layout?.direction === 'col' && p.root.children.length >= 2)
  const edge = (p: IRPage, i: number) => {
    const n = p.root.children[i < 0 ? p.root.children.length - 1 : i]
    return n && !n.absolute ? signature(n, assets) : null
  }
  const h = mostCommon(stacked.map((p) => edge(p, 0)))
  const f = mostCommon(stacked.map((p) => edge(p, -1)))

  // Header and footer often differ in reach: a header with the active menu item marked
  // varies per page while the footer doesn't. Take the parts that cover the most pages.
  // ponytail: an "active item" variant still keeps the header in each page; detecting it
  // and rendering it from the current route would let it join the layout too.
  const options: [string | null, string | null][] = [
    [h, f],
    [null, f],
    [h, null],
  ]
  let best: { headerSig: string | null; footerSig: string | null; using: IRPage[] } | null = null
  for (const [headerSig, footerSig] of options) {
    if (!headerSig && !footerSig) continue
    const using = stacked.filter((p) => (!headerSig || edge(p, 0) === headerSig) && (!footerSig || edge(p, -1) === footerSig))
    if (using.length >= 2 && (!best || using.length > best.using.length)) best = { headerSig, footerSig, using }
  }
  if (!best) return null
  const { headerSig, footerSig, using } = best
  const root = using[0].root
  return {
    root,
    header: headerSig ? root.children[0] : undefined,
    footer: footerSig ? root.children[root.children.length - 1] : undefined,
    pageIds: new Set(using.map((p) => p.id)),
  }
}

// ---------- shared helpers ----------

function context(base: Base, root: RenderContext['root'], page: IRNode | null, bps = ['']): RenderContext {
  return {
    bps,
    assets: base.assets,
    warnings: base.warnings,
    registry: base.registry,
    root,
    h1: page ? largestText(page) : null,
    anchors: page ? anchorsFor(page, base.links.targets) : new Map(),
    pageAnchors: base.links.anchors,
    merged: base.links.merged,
    extra: new Map(),
    states: new Set(),
    usesOverlay: false,
    forms: new Map(),
    replace: new Map(),
    data: base.data,
    bind: new Map(),
    lists: new Set(),
    collections: new Set(),
    searches: new Set(),
    usesSlide: false,
  }
}

const SEARCH_FILTER = (name: string) =>
  `const ${name}Filtered = computed(() => ${name}.value.filter((item) => Object.values(item).some((v) => String(v).toLowerCase().includes(${name}Query.value.trim().toLowerCase()))))`

function scriptLines(ctx: RenderContext, extra: string[] = [], overlayDeclared = false): string[] {
  const imports: string[] = []
  const lines = [...extra]
  const queries = new Set<string>()
  const query = (name: string) => {
    if (queries.has(name)) return
    queries.add(name)
    lines.push(`const ${name}Query = useState('search:${name}', () => '')`)
  }
  for (const name of ctx.lists) {
    const spec = ctx.data.lists.get(name)
    if (!spec) continue
    imports.push(`import { ${spec.getter} } from '~/services/${name}'`)
    lines.push(`const { data: ${name} } = await useAsyncData('${name}', ${spec.getter}, { default: () => [] })`)
    if (ctx.data.searches.has(name)) {
      query(name)
      lines.push(SEARCH_FILTER(name))
    }
  }
  for (const name of ctx.searches) query(name)
  for (const name of ctx.collections) lines.push(`const ${name} = useCollection('${name}')`)
  if (ctx.usesSlide) lines.push(...SLIDE_HELPER)
  if (ctx.usesOverlay && !overlayDeclared) lines.push(OVERLAY_STATE)
  lines.push(...[...ctx.states].sort().map((key) => `const ${key} = ref(0)`))
  for (const f of ctx.forms.values()) {
    lines.push(`const ${f.varName} = ${f.composable}()`)
    lines.push(
      f.successRoute
        ? `const ${f.handler} = async (event: Event) => { if (await ${f.varName}.submit(event)) await navigateTo('${f.successRoute}') }`
        : `const ${f.handler} = (event: Event) => ${f.varName}.submit(event)`,
    )
  }
  return [...imports, ...(imports.length ? [''] : []), ...lines]
}

function sfc(script: string[], template: string): string {
  const parts = script.length ? ['<script setup lang="ts">', ...script, '</script>', ''] : []
  return [...parts, '<template>', template, '</template>', ''].join('\n')
}

function uniqueName(base: string, used: Set<string>): string {
  let name = base
  for (let n = 2; used.has(name); n++) name = `${base}${n}`
  used.add(name)
  return name
}

// "02 / Hero — Music" -> "HeroMusic": last segment, numbering dropped.
function sectionName(name: string): string {
  const segments = nameSegments(name).filter((s) => !/^\d+$/.test(s))
  return pascal(segments[segments.length - 1] ?? '', 'Section')
}

// ---------- files ----------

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
  ).filter((row) => !(row[last] && !kept.has(row[last])))
  const roots: IRBox[] = rp.designs.map((d, i) => ({ ...d.root, children: rows.flatMap((r) => (r[i] ? [r[i]!] : [])) }))

  const ctx = context(base, inLayout ? 'content' : 'page', page.root, rp.bps)
  for (const d of rp.designs.slice(1))
    for (const [id, anchor] of anchorsFor(d.root, base.links.targets)) if (!ctx.anchors.has(id)) ctx.anchors.set(id, anchor)
  const pageName = pascal(page.title, 'Page')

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
    const isSection = row.some((n) => n?.kind === 'box' && n.children.length)
    if (!isSection) return renderRow(row, 2, ctx, {})
    const named = [...row].reverse().find(Boolean)!
    const file = uniqueName(`${pageName}${sectionName(named.name)}`, used)
    const sctx = context(base, ctx.root, page.root, rp.bps)
    sctx.anchors = ctx.anchors
    const body = renderRow(row, 1, sctx, { tag: 'section', fileRoot: true })
    files[`app/components/sections/${file}.vue`] = sfc(scriptLines(sctx), body)
    return `${INDENT.repeat(2)}<${componentTag('Sections', file)} />`
  })

  const rootCls = mergeChain(roots.map((r, i) => ({ cls: nodeClasses(r, null, ctx).cls, bp: rp.bps[i] })))
  const open = `${INDENT}<div${attrs({ cls: rootCls })}`
  const template = lines.length ? [`${open}>`, ...lines, `${INDENT}</div>`].join('\n') : `${open} />`
  const meta = shell && !inLayout ? ['definePageMeta({ layout: false })'] : []
  return sfc(scriptLines(ctx, [`useHead({ title: ${JSON.stringify(page.title)} })`, ...meta]), template)
}

export function renderLayout(shell: Shell, base: Base): string {
  const designs = shell.designs ?? [{ root: shell.root, header: shell.header, footer: shell.footer }]
  const ctx = context(base, 'page', shell.root, shell.bps)
  ctx.h1 = null // headings belong to pages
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
      return node ? { node, parent: d.root, parentBleed: true, i } : undefined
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

// Counterparts of the shell's header and footer in the narrower designs of the page it was taken from.
export function attachNarrowShell(shell: Shell, pages: ResponsivePage[], assets: Record<string, string>) {
  const rp = pages.find((p) => widest(p).root === shell.root)
  if (!rp || rp.designs.length < 2) return
  const last = rp.designs.length - 1
  const rows = alignAll(
    rp.designs.map((d) => d.root.children),
    assets,
  )
  const header = rows.find((r) => shell.header && r[last] === shell.header)
  const footer = rows.find((r) => shell.footer && r[last] === shell.footer)
  shell.designs = rp.designs.map((d, i) => ({ root: d.root, header: header?.[i], footer: footer?.[i] }))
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

// An overlay: teleported to <body>, fixed over the page, closes on Esc (and on backdrop click if set).
export function renderOverlay(o: IROverlay, base: Base): string {
  const ctx = context(base, 'overlay', null)
  // "Manual": placed where the designer put it over the frame (a dropdown under the header).
  ctx.overlayFull = o.offset?.full
  const at = o.offset
    ? [...(o.offset.y > 0 ? [sp('mt', o.offset.y)] : []), ...(!o.offset.full && o.offset.x > 0 ? [sp('ml', o.offset.x)] : [])]
    : []
  const depth = o.animation ? 4 : 3 // inside <Transition> one level deeper
  const content = renderNode(o.root, null, depth, ctx, false, false, { fileRoot: true, cls: at.length ? at : undefined })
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

const EASE: Record<string, string> = { 'ease-in': 'ease-in', 'ease-out': 'ease-out', 'ease-in-out': 'ease-in-out', linear: 'ease-linear' }

// The prototype's overlay transition as Vue <Transition> classes. The backdrop (first child) fades;
// a "Move in" overlay slides its panel (last child) in from that side. Closing plays it backwards.
function transitionAttrs(a: NonNullable<IROverlay['animation']>): Attrs {
  const timing = [`duration-[${a.duration}ms]`, EASE[a.easing] ?? `ease-[${a.easing}]`]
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
function groupName(nodes: IRNode[]): string {
  const segs = nodes.map((n) => nameSegments((n.kind === 'box' && n.component) || n.name).filter((s) => !/^\d+$/.test(s)))
  const common: string[] = []
  for (let i = 0; segs.every((s) => s[i] !== undefined && s[i] === segs[0][i]); i++) common.push(segs[0][i])
  const first = segs[0]
  return pascal(common.length ? common.join(' ') : (first[first.length - 1] ?? ''), 'Block')
}

// Blocks that occur at least twice become components; give them names and props.
export function nameGroups(registry: Registry) {
  const used = new Set<string>()
  for (const g of registry.groups.values()) {
    if (g.instances.length < 2) continue
    g.name = uniqueName(groupName(g.nodes), used)
    finalizeGroup(g)
  }
}

export function renderComponent(g: Group): string {
  const props = g.propNames!.filter((p): p is string => !!p)
  const script = props.length ? [`defineProps<{ ${props.map((p) => `${p}: string`).join('; ')} }>()`] : []
  return sfc(script, fillTemplate(g))
}
