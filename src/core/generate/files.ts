// Assembles Vue files: pages, sections, the shared layout, overlays, app.vue, UI components. Pure.

import type { IRBox, IRNode, IROverlay, IRPage, IRWarning } from '../ir.ts'
import { nameSegments } from '../pages.ts'
import { pascal } from '../slug.ts'
import { type DataSpec, SLIDE_HELPER } from './lists.ts'
import { attrs, INDENT } from './markup.ts'
import { align, type Entry, mergeClasses, type ResponsivePage } from './responsive.ts'
import { nodeClasses } from './tailwind.ts'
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
} from './vue.ts'

export interface Base {
  assets: Record<string, string>
  warnings: IRWarning[]
  registry: Registry
  data: DataSpec
}

// Header/footer shared by pages: moved into app/layouts/default.vue.
export interface Shell {
  root: IRBox // a page root that uses the layout (its background and parent context)
  header?: IRNode
  footer?: IRNode
  pageIds: Set<string> // pages that use the layout; the rest get `layout: false`
  // Responsive: the same parts in the narrow design of that page (attachNarrowShell).
  baseRoot?: IRBox
  baseHeader?: IRNode
  baseFooter?: IRNode
  bp?: string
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

function context(base: Base, root: RenderContext['root'], page: IRNode | null, bp = 'lg'): RenderContext {
  return {
    bp,
    assets: base.assets,
    warnings: base.warnings,
    registry: base.registry,
    root,
    h1: page ? largestText(page) : null,
    anchors: page ? anchorsFor(page) : new Map(),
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

// A page: its base (narrow) design, plus the wide one when the route has both (responsive.ts).
export function renderPage(rp: ResponsivePage, shell: Shell | null, base: Base, files: Record<string, string>): string {
  const page = rp.base
  const wide = rp.alt
  const inLayout = !!shell?.pageIds.has((wide ?? page).id)
  const strip = (root: IRBox) => {
    const all = root.children
    return inLayout ? all.slice(shell!.header ? 1 : 0, shell!.footer ? all.length - 1 : all.length) : all
  }

  // Top-level blocks of the two designs, paired. Blocks that moved into the layout go,
  // together with their narrow counterparts.
  let entries: Entry[]
  if (wide) {
    const kept = new Set(strip(wide.root))
    entries = align(page.root.children, wide.root.children, base.assets).filter((e) => !(e.alt && !kept.has(e.alt)))
  } else {
    entries = strip(page.root).map((n) => ({ base: n }))
  }
  const root: IRBox = { ...page.root, children: entries.flatMap((e) => (e.base ? [e.base] : [])) }
  const wideRoot: IRBox | null = wide ? { ...wide.root, children: entries.flatMap((e) => (e.alt ? [e.alt] : [])) } : null

  const ctx = context(base, inLayout ? 'content' : 'page', page.root, rp.bp)
  if (wide) for (const [id, anchor] of anchorsFor(wide.root)) if (!ctx.anchors.has(id)) ctx.anchors.set(id, anchor)
  const pageName = pascal(page.title, 'Page')

  const renderEntry = (e: Entry, depth: number, c: RenderContext, opts: NodeOptions) => {
    if (e.base && e.alt)
      return renderNode(e.base, root, depth, c, true, false, { ...opts, alt: { node: e.alt, parent: wideRoot, parentBleed: true } })
    if (e.base) return renderNode(e.base, root, depth, c, true, false, wide ? { ...opts, cls: [`${rp.bp}:hidden`] } : opts)
    return renderNode(e.alt!, wideRoot, depth, c, true, false, { ...opts, cls: [`max-${rp.bp}:hidden`] })
  }

  // Every top-level block with content becomes a section component. One flat folder:
  // Nuxt drops repeated words between nested folders and file names (Catalog/CatalogIntro.vue
  // -> <SectionsCatalogIntro>), which would make tag names hard to predict.
  const used = new Set<string>()
  const lines = entries.map((e) => {
    const isSection = [e.base, e.alt].some((n) => n?.kind === 'box' && n.children.length)
    if (!isSection) return renderEntry(e, 2, ctx, {})
    const file = uniqueName(`${pageName}${sectionName((e.alt ?? e.base)!.name)}`, used)
    const sctx = context(base, ctx.root, page.root, rp.bp)
    sctx.anchors = ctx.anchors
    const body = renderEntry(e, 1, sctx, { tag: 'section', fileRoot: true })
    files[`app/components/sections/${file}.vue`] = sfc(scriptLines(sctx), body)
    return `${INDENT.repeat(2)}<${componentTag('Sections', file)} />`
  })

  let rootCls = nodeClasses(root, null, ctx).cls
  if (wideRoot) rootCls = mergeClasses(rootCls, nodeClasses(wideRoot, null, ctx).cls, rp.bp)
  const open = `${INDENT}<div${attrs({ cls: rootCls })}`
  const template = lines.length ? [`${open}>`, ...lines, `${INDENT}</div>`].join('\n') : `${open} />`
  const meta = shell && !inLayout ? ['definePageMeta({ layout: false })'] : []
  return sfc(scriptLines(ctx, [`useHead({ title: ${JSON.stringify(page.title)} })`, ...meta]), template)
}

export function renderLayout(shell: Shell, base: Base): string {
  const ctx = context(base, 'page', shell.root, shell.bp)
  ctx.h1 = null // headings belong to pages
  const bg = shell.root.style.fills?.[0]
  const wrapper = ['flex', 'min-h-screen', 'flex-col', ...(bg?.type === 'solid' ? [`bg-[${bg.color}]`] : [])]
  // The shell comes from the wide designs; with a narrow counterpart the part is merged, without
  // one it's wide-only (the narrow pages keep their own version).
  const part = (wideNode: IRNode | undefined, narrow: IRNode | undefined, tag: string) => {
    if (!wideNode) return []
    if (shell.baseRoot && narrow) {
      return [
        renderNode(narrow, shell.baseRoot, 2, ctx, true, false, {
          tag,
          fileRoot: true,
          alt: { node: wideNode, parent: shell.root, parentBleed: true },
        }),
      ]
    }
    const cls = shell.baseRoot ? [`max-${shell.bp}:hidden`] : undefined
    return [renderNode(wideNode, shell.root, 2, ctx, true, false, { tag, fileRoot: true, cls })]
  }
  const template = [
    `${INDENT}<div${attrs({ cls: wrapper })}>`,
    ...part(shell.header, shell.baseHeader, 'header'),
    `${INDENT.repeat(2)}<main class="flex flex-1 flex-col">`,
    `${INDENT.repeat(3)}<slot />`,
    `${INDENT.repeat(2)}</main>`,
    ...part(shell.footer, shell.baseFooter, 'footer'),
    `${INDENT}</div>`,
  ].join('\n')
  return sfc(scriptLines(ctx), template)
}

// Narrow counterparts of the shell's header and footer, from the page the shell was taken from.
export function attachNarrowShell(shell: Shell, pages: ResponsivePage[], assets: Record<string, string>) {
  const rp = pages.find((p) => (p.alt ?? p.base).root === shell.root)
  if (!rp?.alt) return
  const entries = align(rp.base.root.children, rp.alt.root.children, assets)
  shell.baseRoot = rp.base.root
  shell.bp = rp.bp
  shell.baseHeader = entries.find((e) => shell.header && e.alt === shell.header)?.base
  shell.baseFooter = entries.find((e) => shell.footer && e.alt === shell.footer)?.base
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
  const content = renderNode(o.root, null, 3, ctx, false, false, { fileRoot: true })
  const backdrop = ['absolute', 'inset-0', ...(o.backdrop ? [`bg-[${o.backdrop}]`] : [])]
  const script = [
    OVERLAY_STATE,
    'const close = () => { overlay.value = null }',
    "const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }",
    "onMounted(() => window.addEventListener('keydown', onKey))",
    "onBeforeUnmount(() => window.removeEventListener('keydown', onKey))",
  ]
  const template = [
    `${INDENT}<Teleport to="body">`,
    `${INDENT.repeat(2)}<div${attrs({ cls: ['fixed', 'inset-0', 'z-50', 'flex', ...POSITION[o.position]] }, { role: 'dialog', 'aria-modal': 'true' })}>`,
    `${INDENT.repeat(3)}<div${attrs({ cls: backdrop }, { 'aria-hidden': 'true', ...(o.closeOnOutside ? { '@click': 'close()' } : {}) })} />`,
    content,
    `${INDENT.repeat(2)}</div>`,
    `${INDENT}</Teleport>`,
  ].join('\n')
  return sfc(scriptLines(ctx, script, true), template)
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
    ...overlays.map((o) => `${INDENT}<${componentTag('Overlays', o.name)} v-if="overlay === '${o.name}'" />`),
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
