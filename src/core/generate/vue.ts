// IR nodes -> Vue template markup. Pure. File assembly lives in files.ts.

import { childNodes, type IRBox, type IRLink, type IRNode, type IRPaint, type IRText, type IRWarning } from '../ir.ts'
import { isDefaultName } from '../pages.ts'
import { slugify } from '../slug.ts'
import { renderField } from './fields.ts'
import { type Attrs, attrs, escapeAttr, escapeJs, escapeText, INDENT, textBody } from './markup.ts'
import { alignAll, hiddenClasses, mergeable, mergeChain, mergeClasses } from './responsive.ts'
import {
  type ClassContext,
  type Classes,
  easeClass,
  isBleed,
  isRule,
  nodeClasses,
  ownClasses,
  placementClasses,
  textClasses,
  withoutBodyFont,
} from './tailwind.ts'

export { escapeText } from './markup.ts'

const textOf = (n: IRNode): string => (n.kind === 'text' ? n.spans.map((s) => s.text).join('') : childNodes(n).map(textOf).join(' '))

export interface RenderContext extends ClassContext {
  warnings: IRWarning[]
  h1: IRText | null // the single <h1> of the page
  bigHeadings?: boolean // the page has 32px+ headings besides the h1 (they are the h2s)
  headings?: Map<IRText, number> // heading levels of the page's texts, in reading order (headingLevels)
  anchors: Map<string, string> // node id -> element id, for "Scroll to" targets on this page
  pageAnchors: Map<string, { id: string; route: string }> // the same for every page (links from overlays, other pages)
  merged: Map<string, string[]> // node id -> ids of the layers merged with it across designs (filled while rendering)
  extra: Map<string, string[]> // node id -> classes added from outside (hover/press states of an ancestor)
  states: Set<string> // variant switch keys used in this file
  usesOverlay: boolean // this file opens or closes overlays
  timers?: string[] // script of the prototype's "After delay" timers in this file
  swaps?: Map<string, { variant: string; node: IRNode }> // layer id -> what a hover/press look shows instead (text, icon)
  nestedHover?: Set<string> // hover/press layers inside another one: their own named group
  replace: Map<string, Replacement> // node id -> renders instead of the node (a field's control)
  shownOn?: Map<string, string[]> // node id -> routes: a layout layer drawn on some pages only
  registry?: Registry // reusable components (absent while rendering a component's own template)
  props?: PropCollector // set while rendering a component template: content becomes props
  bps: string[] // responsive: breakpoint prefix where each design of the page takes over ("" for the base)
  eager?: Set<string> // images on the first screen of their page (the rest load lazily)
  own?: Record<string, string> // Figma component name -> the team's own component that replaces its instances
}

// A layer as drawn in one design of a responsive page (design i of ctx.bps), with its place there.
export interface Alt {
  node: IRNode
  parent: IRBox | null
  parentBleed: boolean
  i: number
}

// Renders a node, at a position in the tree, through the normal pipeline.
export type RenderAt = (node: IRNode, parent: IRBox | null, depth: number, opts?: NodeOptions) => string
export type Replacement = (node: IRNode, parent: IRBox | null, depth: number) => string

// ---------- reusable components ----------

// While a candidate subtree is rendered as a template, every piece of content that may
// differ between copies (text, image, link) becomes a token "@@<n>@@" with a recorded value.
// Copies whose templates are equal are the same component; tokens become props.
export interface PropDef {
  kind: 'text' | 'attr' | 'expr' // text content, bound attribute (:src="x"), or JS expression
  hint: string // prop name suggestion
}

interface PropCollector {
  defs: PropDef[]
  values: string[]
}

export interface Group {
  template: string
  defs: PropDef[]
  instances: string[][] // prop values of every copy
  nodes: IRNode[]
  name?: string // component name, set by finalize
  listItem?: boolean // every copy is an item of a list (nameGroups): the root is an <li>
  propNames?: (string | null)[] // null: same value everywhere, inlined as a constant
  used?: boolean
}

export interface Registry {
  mode: 'collect' | 'render'
  groups: Map<string, Group> // template -> group
  parentOf: Map<IRNode, IRBox | null> // every layer seen while collecting
  lists: Set<IRNode> // boxes whose children are all copies of one component: <ul> (nameGroups)
}

function token(ctx: RenderContext, kind: PropDef['kind'], hint: string, value: string): string | null {
  if (!ctx.props) return null
  ctx.props.defs.push({ kind, hint })
  ctx.props.values.push(value)
  return `@@${ctx.props.values.length - 1}@@`
}

const NESTED_COMPONENT_LINKS = new Set(['page', 'url', 'back'])

function eligible(node: IRNode, ctx: RenderContext, insideLink: boolean): boolean {
  if (node.kind !== 'box') return false
  let content = 0
  let ok = true
  const walk = (n: IRNode) => {
    // Interactive parts (switches, anchors, text fields) stay where they are.
    if (n.kind === 'switch' || ctx.anchors.has(n.id) || n.role) ok = false
    if (n.link && !NESTED_COMPONENT_LINKS.has(n.link.type)) ok = false
    if (n.kind === 'text') {
      content++
      if (n.spans.some((s) => s.style.link && !NESTED_COMPONENT_LINKS.has(s.style.link.type))) ok = false
    }
    if (n.kind === 'image' || n.kind === 'svg') content++
    childNodes(n).forEach(walk)
  }
  walk(node)
  // Inside a clickable parent, inner links need @click.stop: a different template.
  if (insideLink && containsLink(node)) return false
  return ok && content >= 2
}

// The node rendered as a component template (no placement classes on its root), or null.
function componentTemplate(node: IRNode, parent: IRBox, ctx: RenderContext, parentBleed: boolean, insideLink: boolean) {
  if (!eligible(node, ctx, insideLink)) return null
  const props: PropCollector = { defs: [], values: [] }
  const sub: RenderContext = {
    ...ctx,
    props,
    registry: undefined,
    warnings: [],
    states: new Set(),
    usesOverlay: false,
  }
  const template = renderNode(node, parent, 1, sub, parentBleed, false, { componentRoot: true })
  return { template, ...props }
}

const RESERVED_PROPS = new Set(['class', 'style', 'key', 'ref', 'is', 'slot'])

const camel = (s: string) => {
  const words = slugify(s).split('-').filter(Boolean)
  return words.map((w, i) => (i ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join('')
}

// Prop names and constants, once every copy has been seen.
export function finalizeGroup(g: Group) {
  const used = new Set<string>()
  g.propNames = g.defs.map((def, i) => {
    if (g.instances.every((values) => values[i] === g.instances[0][i])) return null
    let base = camel(def.hint) || 'value'
    // An identifier can't start with a digit (a price "£250" gives "250"): prefix, don't suffix.
    if (/^[0-9]/.test(base)) base = `value${base}`
    if (RESERVED_PROPS.has(base)) base = `${base}Prop`
    let name = base
    for (let n = 2; used.has(name); n++) name = `${base}${n}`
    used.add(name)
    return name
  })
}

// Template with tokens replaced: props by name, constants by their value.
export function fillTemplate(g: Group): string {
  const value = (i: number) => g.instances[0][i]
  // A list item: the root <div> (never a link: see nameGroups) becomes an <li>.
  const template = g.listItem ? g.template.replace(/^(\s*)<div\b/, '$1<li').replace(/<\/div>(\s*)$/, '</li>$1') : g.template
  return template
    .replace(/ class="([^"]*)mask-\[url\(@@(\d+)@@\)\]([^"]*)"/g, (_, a: string, i: string, b: string) => {
      // A tinted icon (see renderNode): a prop can't go in a class, so its picture is set by style.
      const name = g.propNames![+i]
      if (!name) return ` class="${a}mask-[url(${value(+i)})]${b}"`
      return ` class="${`${a} ${b}`.trim().replace(/\s+/g, ' ')}" :style="{ maskImage: \`url(\${${name}})\` }"`
    })
    .replace(/:([\w-]+)="@@(\d+)@@"/g, (_, attr: string, i: string) => {
      const name = g.propNames![+i]
      return name ? `:${attr}="${name}"` : `${attr}="${escapeAttr(value(+i))}"`
    })
    .replace(/@@(\d+)@@/g, (_, i: string) => {
      const name = g.propNames![+i]
      if (g.defs[+i].kind === 'text') return name ? `{{ ${name} }}` : textBody(value(+i))
      return name ?? escapeAttr(escapeJs(value(+i)))
    })
}

// <UiCard title="..." class="..."/> for one copy of a component.
function componentUsage(g: Group, values: string[], placement: string[], pad: string): string {
  const props: Attrs = {}
  g.propNames!.forEach((name, i) => {
    // Attributes are written hyphenated in templates: productDescription -> product-description.
    if (name) props[name.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)] = values[i]
  })
  return `${pad}<${componentTag('Ui', g.name!)}${attrs({ cls: placement }, props)} />`
}

// The tag Nuxt auto-imports a component under: directory prefix + file name, except that a
// file name already starting with the prefix isn't prefixed twice (ui/UiKit.vue -> <UiKit>).
export function componentTag(prefix: string, file: string): string {
  return file.toLowerCase().startsWith(prefix.toLowerCase()) ? file : `${prefix}${file}`
}

// ---------- links ----------

interface Clickable {
  tag: string
  attrs: Attrs
}

// The JS a click runs (for buttons and click handlers). Overlays use shared state
// (useState('overlay')), so any page, section or overlay can open and close them.
function action(link: IRLink, ctx: RenderContext): string {
  switch (link.type) {
    case 'back':
      return '$router.back()'
    case 'page':
      return `navigateTo(${token(ctx, 'expr', 'to', link.route) ?? escapeJs(link.route)})`
    case 'url': {
      const url = token(ctx, 'expr', 'href', link.url) ?? escapeJs(link.url)
      return `navigateTo(${url}, { external: true${link.newTab ? ", open: { target: '_blank' }" : ''} })`
    }
    case 'overlay':
      return `overlay = ${escapeJs(link.overlay)}`
    case 'close':
      return 'overlay = null'
    case 'state':
      return `${link.key} = ${link.value}`
    case 'scroll':
      return scrollCall(link.target)
    case 'scheme':
      return `setScheme(${escapeJs(link.scheme)})${link.also ? `; ${action(link.also, ctx)}` : ''}`
  }
}

// "After delay": once shown that long (and while `unless` is false), do what the prototype does.
// The timer restarts when the state shows again and stops when the page leaves; not on the server.
export function addTimer(ctx: RenderContext, timer: NonNullable<IRNode['timer']>, unless?: string) {
  const { link } = timer
  if (link.type === 'overlay' || link.type === 'close') ctx.usesOverlay = true
  if (link.type === 'state') ctx.states.add(link.key)
  const run =
    link.type === 'overlay'
      ? `overlay.value = ${escapeJs(link.overlay)}`
      : link.type === 'close'
        ? 'overlay.value = null'
        : link.type === 'state'
          ? `${link.key}.value = ${link.value}`
          : link.type === 'back'
            ? 'useRouter().back()'
            : link.type === 'scroll'
              ? null // ponytail: scrolling by itself after a delay is rare; add when a design needs it
              : action(link, ctx)
  if (!run) return
  ctx.timers ??= []
  ctx.timers.push(
    'watchEffect((onCleanup) => {',
    `  if (import.meta.server${unless ? ` || ${unless}` : ''}) return`,
    `  const timer = setTimeout(() => { ${run} }, ${timer.after})`,
    '  onCleanup(() => clearTimeout(timer))',
    '})',
  )
}

// A merged layer is one element with one id: its versions in the designs share it, whichever
// version a link points at (a desktop link to "Marquee", a mobile one to "Marquee Mobile").
function mergedAnchor<T>(anchors: Map<string, T>, merged: Map<string, string[]>, id: string): T | undefined {
  for (const i of merged.get(id) ?? [id]) {
    const a = anchors.get(i)
    if (a) return a
  }
  return undefined
}

// "#features" or "/catalog#features" -> scrollToSection($router, 'features', '/catalog') (app/utils).
function scrollCall(href: string): string {
  const [page, id] = href.split('#')
  return `scrollToSection($router, ${escapeJs(id)}${page ? `, ${escapeJs(page)}` : ''})`
}

// How a clicked element is rendered:
//  - normally a real link/button: <NuxtLink>, <a>, <button> (keyboard and screen readers for free)
//  - asHandler: a <div> with a click handler, used when the element contains other links,
//    because links can't be nested in HTML. Inner links then stop the click from bubbling.
function clickable(link: IRLink, ctx: RenderContext, { asHandler = false, stop = false } = {}): Clickable {
  for (const l of [link, link.type === 'scheme' ? link.also : undefined]) {
    if (l?.type === 'overlay' || l?.type === 'close') ctx.usesOverlay = true
    if (l?.type === 'state') ctx.states.add(l.key)
  }
  // Scroll targets become hrefs: "#features" on this page; from an overlay or another page, the
  // target's page with the anchor ("/#features": the router goes there and scrolls).
  if (link.type === 'scroll') {
    const here = mergedAnchor(ctx.anchors, ctx.merged, link.target)
    const there = mergedAnchor(ctx.pageAnchors, ctx.merged, link.target)
    link = { type: 'scroll', target: here ? `#${here}` : there ? `${there.route}#${there.id}` : `#${link.target}` }
  }

  const click = stop ? '@click.stop' : '@click'
  if (asHandler) {
    const run = action(link, ctx)
    const role = link.type === 'page' || link.type === 'url' || link.type === 'scroll' ? 'link' : 'button'
    return { tag: 'div', attrs: { role, tabindex: '0', [click]: run, '@keydown.enter': run } }
  }
  const stopAttr: Attrs = stop ? { '@click.stop': null } : {}
  if (link.type === 'page') {
    const t = token(ctx, 'attr', 'to', link.route)
    return { tag: 'NuxtLink', attrs: { ...(t ? { ':to': t } : { to: link.route }), ...stopAttr } }
  }
  // Like the prototype: the page scrolls, the address stays as it is. The href keeps it a real
  // link (open in a new tab, screen readers); a menu overlay closes on the way.
  if (link.type === 'scroll') {
    const inOverlay = ctx.root === 'overlay'
    if (inOverlay) ctx.usesOverlay = true
    const run = `${inOverlay ? 'overlay = null; ' : ''}${scrollCall(link.target)}`
    return { tag: 'a', attrs: { href: link.target, [`${click}.prevent`]: run } }
  }
  if (link.type === 'url') {
    const t = token(ctx, 'attr', 'href', link.url)
    const target: Attrs = link.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}
    return { tag: 'a', attrs: { ...(t ? { ':href': t } : { href: link.url }), ...target, ...stopAttr } }
  }
  return { tag: 'button', attrs: { type: 'button', [click]: action(link, ctx) } }
}

export function containsLink(n: IRNode): boolean {
  if (n.link) return true
  if (n.kind === 'text') return n.spans.some((s) => s.style.link)
  return childNodes(n).some(containsLink)
}

const withPointer = (c: Classes): Classes => ({ ...c, cls: [...c.cls, 'cursor-pointer'] })

// ---------- page-level analysis ----------

function scrollTargets(n: IRNode, out: Set<string>) {
  if (n.link?.type === 'scroll') out.add(n.link.target)
  if (n.kind === 'text') for (const s of n.spans) if (s.style.link?.type === 'scroll') out.add(s.style.link.target)
  childNodes(n).forEach((c) => scrollTargets(c, out))
}

// Readable, unique element ids for every "Scroll to" target in the tree; `extra`: targets of
// links from elsewhere (overlays, other pages).
export function anchorsFor(root: IRNode, extra: Set<string> = new Set()): Map<string, string> {
  const targets = new Set(extra)
  scrollTargets(root, targets)
  const anchors = new Map<string, string>()
  const used = new Set<string>()
  const walk = (n: IRNode) => {
    if (targets.has(n.id)) {
      const parts = n.name.split('/')
      const base = slugify(parts[parts.length - 1]) || 'section'
      let id = base
      for (let i = 2; used.has(id); i++) id = `${base}-${i}`
      used.add(id)
      anchors.set(n.id, id)
    }
    childNodes(n).forEach(walk)
  }
  walk(root)
  return anchors
}

// The same line as a top border, its height from the border alone.
function asRule(n: IRBox): IRBox {
  const fill = n.style.fills![0] as Extract<IRPaint, { type: 'solid' }>
  const border = {
    color: fill.color,
    name: fill.name,
    width: [n.height, 0, 0, 0] as [number, number, number, number],
    align: 'inside' as const,
    dashed: false,
  }
  return { ...n, sizing: { ...n.sizing, v: 'hug' }, style: { ...n.style, fills: [], border } }
}

export function largestText(root: IRNode): IRText | null {
  let best: IRText | null = null
  let bestSize = 0
  const walk = (n: IRNode) => {
    if (n.kind === 'text') {
      const size = textSize(n)
      if (size > bestSize) {
        best = n
        bestSize = size
      }
    }
    childNodes(n).forEach(walk)
  }
  walk(root)
  return best
}

// ---------- nodes ----------

export interface NodeOptions {
  tag?: string // element to use (section, header, form, label, button…)
  componentRoot?: boolean // rendering a component template: no placement classes, no nesting
  fileRoot?: boolean // root of a file (section, layout part): never replaced by a component
  attrs?: Attrs // extra attributes on the element
  cls?: string[] // extra classes
  prepend?: string // markup placed first inside the element
  skipRole?: boolean // the field is already being handled (fields.ts)
  at?: number // responsive: the design this node comes from (default 0, the base)
  alts?: Alt[] // responsive: the same layer in wider designs, mergeable with it, narrow to wide
}

// One layer drawn in several designs (vs[i]: its version in design i, undefined where absent).
// Consecutive versions that can be one element are merged; each element is hidden at the
// widths of the designs it doesn't stand for.
export function renderVariants(
  vs: (Alt | undefined)[],
  depth: number,
  ctx: RenderContext,
  insideLink: boolean,
  opts: NodeOptions = {},
): string {
  const runs: Alt[][] = []
  for (const v of vs) {
    if (!v) continue
    const run = runs[runs.length - 1]
    const prev = run?.[run.length - 1]
    if (prev && mergeable(prev.node, v.node, ctx.assets)) run.push(v)
    else runs.push([v])
  }
  return runs
    .map((run) => {
      const present = vs.map((_, i) => run.some((v) => v.i === i))
      const cls = [...(opts.cls ?? []), ...hiddenClasses(present, ctx.bps)]
      const [first, ...alts] = run
      return renderNode(first.node, first.parent, depth, ctx, first.parentBleed, insideLink, {
        ...opts,
        cls: cls.length ? cls : undefined,
        at: first.i,
        alts: alts.length ? alts : undefined,
      })
    })
    .join('\n')
}

export function renderNode(
  node: IRNode,
  parent: IRBox | null,
  depth: number,
  ctx: RenderContext,
  parentBleed = false,
  insideLink = false,
  opts: NodeOptions = {},
): string {
  const pad = INDENT.repeat(depth)

  const replacement = ctx.replace.get(node.id)
  if (replacement) return replacement(node, parent, depth)

  // An instance of a component the team has in code already: theirs, placed as drawn, its text inside.
  // ponytail: variant properties aren't passed as props; the IR would need them.
  const own = node.kind === 'box' && node.component ? ctx.own?.[node.component] : undefined
  if (own) {
    const label = escapeText(textOf(node).replace(/\s+/g, ' ').trim())
    const open = `${pad}<${own}${attrs({ cls: placementClasses(node, parent, ctx, parentBleed) })}`
    return label ? `${open}>${label}</${own}>` : `${open} />`
  }

  // A layout layer drawn on some pages only (the current menu item's underline): shown on their routes.
  const routes = ctx.shownOn?.get(node.id)
  if (routes && !opts.attrs?.['v-if']) {
    const list = routes.map((r) => `'${r}'`)
    const cond = list.length === 1 ? `$route.path === ${list[0]}` : `[${list.join(', ')}].includes($route.path)`
    return renderNode(node, parent, depth, ctx, parentBleed, insideLink, {
      ...opts,
      fileRoot: true,
      attrs: { ...opts.attrs, 'v-if': cond },
    })
  }

  // A divider line (a thin filled box): an <hr>, its border the line.
  if (isRule(node) && opts.tag !== 'hr') {
    const rule = (n: IRNode) => (isRule(n) ? asRule(n) : n)
    const alts = opts.alts?.map((a) => ({ ...a, node: rule(a.node) }))
    return renderNode(rule(node), parent, depth, ctx, parentBleed, insideLink, { ...opts, tag: 'hr', alts })
  }

  // Responsive: the same layer in wider designs (already checked to be mergeable, renderVariants).
  const alts = opts.alts ?? []

  // A text field (notation): fields.ts renders the box back through here, with the control inside.
  if (node.role?.type === 'field' && !opts.skipRole) {
    const at: RenderAt = (n, p, d, o = {}) =>
      n.id === node.id // the field's own box: render it normally this time
        ? renderNode(n, p, d, ctx, parentBleed, insideLink, { ...opts, ...o, cls: [...(opts.cls ?? []), ...(o.cls ?? [])], skipRole: true })
        : renderNode(n, p, d, ctx, false, insideLink, o)
    return renderField(node, node.role, parent, depth, ctx, at, opts.cls)
  }

  if (node.kind === 'switch') {
    ctx.states.add(node.key)
    return node.states
      .map((state, i) => {
        const cond = i === 0 ? `v-if="${node.key} === 0"` : `v-else-if="${node.key} === ${i}"`
        if (state.timer) addTimer(ctx, state.timer, `${node.key}.value !== ${i}`)
        const inner = renderNode(state, parent, depth + 1, ctx, parentBleed, insideLink, { cls: opts.cls })
        return [`${pad}<template ${cond}>`, inner, `${pad}</template>`].join('\n')
      })
      .join('\n')
  }

  if (ctx.registry?.mode === 'collect') ctx.registry.parentOf.set(node, parent)

  // Repeated blocks become components: count copies first ("collect"), then use them ("render").
  // (Not for merged responsive layers: their classes depend on two designs.)
  if (parent && ctx.registry && !opts.componentRoot && !opts.fileRoot && !alts.length) {
    const t = componentTemplate(node, parent, ctx, parentBleed, insideLink)
    if (t) {
      const reg = ctx.registry
      if (reg.mode === 'collect') {
        const g = reg.groups.get(t.template) ?? { template: t.template, defs: t.defs, instances: [], nodes: [] }
        g.instances.push(t.values)
        g.nodes.push(node)
        reg.groups.set(t.template, g)
      } else {
        const g = reg.groups.get(t.template)
        if (g?.name) {
          g.used = true
          return componentUsage(g, t.values, [...placementClasses(node, parent, ctx, parentBleed), ...(opts.cls ?? [])], pad)
        }
      }
    }
  }

  let base = opts.componentRoot ? ownClasses(node, parent, ctx, parentBleed) : nodeClasses(node, parent, ctx, parentBleed)
  if (alts.length) {
    const wider = alts.map((a) => ({ cls: nodeClasses(a.node, a.parent, ctx, a.parentBleed).cls, bp: ctx.bps[a.i] }))
    base = { ...base, cls: mergeChain([{ cls: base.cls, bp: '' }, ...wider]) }
  }
  if (node.kind === 'box' && (node.hover || node.press)) stateClasses(node, parent, ctx, parentBleed)
  const extra = [...(opts.cls ?? []), ...(ctx.extra.get(node.id) ?? [])]
  const c: Classes = extra.length ? { ...base, cls: [...base.cls, ...extra] } : base
  // A merged layer: the link may point at its version in another design.
  if (alts.length) {
    const group = [node.id, ...alts.map((a) => a.node.id)]
    for (const id of group) ctx.merged.set(id, group)
  }
  const anchor = mergedAnchor(ctx.anchors, ctx.merged, node.id)
  const idAttr: Attrs = { ...(anchor ? { id: anchor } : {}), ...opts.attrs }

  switch (node.kind) {
    case 'box': {
      const hasInnerLinks = node.children.some(containsLink)
      const cl = node.link ? clickable(node.link, ctx, { asHandler: hasInnerLinks, stop: insideLink }) : null
      const list = !alts.length && ctx.registry?.lists.has(node)
      const tag = cl?.tag ?? opts.tag ?? (list ? 'ul' : 'div')
      // (An <hr> has a 1px top border already.)
      const own = tag === 'hr' ? { ...c, cls: c.cls.filter((k) => k !== 'border-t') } : c
      // A link of icons only (a theme button, a social icon in a frame): named for screen readers.
      const wordless = (n: IRNode): boolean => n.kind !== 'text' && childNodes(n).every(wordless)
      const label: Attrs = node.link && wordless(node) ? { 'aria-label': linkLabel(node, node.link) } : {}
      const open = `${pad}<${tag}${attrs(cl ? withPointer(own) : own, { ...idAttr, ...cl?.attrs, ...label })}`
      if (!node.children.length && !opts.prepend) return `${open} />`
      const bleed = isBleed(node, parent, parentBleed, ctx.root !== 'overlay')
      const inLink = insideLink || !!node.link
      const children = alts.length
        ? renderAligned({ node, parent, parentBleed, i: opts.at ?? 0 }, alts, depth + 1, ctx, inLink)
        : node.children.map((child) => renderNode(child, node, depth + 1, ctx, bleed, inLink))
      if (opts.prepend) children.unshift(`${pad}${INDENT}${opts.prepend}`)
      return [`${open}>`, ...children, `${pad}</${tag}>`].join('\n')
    }

    case 'image':
    case 'svg': {
      const url = ctx.assets[node.asset]
      if (!url) {
        if (!ctx.props) ctx.warnings.push({ nodeId: node.id, nodeName: node.name, message: 'Asset is missing; rendered as a placeholder.' })
        return `${pad}<div${attrs({ ...c, cls: [...c.cls, 'bg-[#d4d4d8]'] }, idAttr)} />`
      }
      // A video: plays muted in a loop like Figma's, its first frame showing until it loads. The file is
      // added later: bound, the build doesn't look for it (a plain src is bundled as an import).
      if (node.kind === 'image' && node.video) {
        const media = { ...idAttr, ':src': escapeJs(node.video), poster: url, autoplay: null, muted: null, loop: null, playsinline: null }
        return `${pad}<video${attrs(c, media)} />`
      }
      const srcTok = token(ctx, 'attr', 'image', url)
      const src: Attrs = srcTok ? { ':src': srcTok } : { src: url }
      // Icons are decorative by default; images get their layer name as alt text (unless it says nothing,
      // or the link it sits in names itself with text: "Basket КОШИК (0)" would say it twice).
      const besideText = !!parent?.link && parent.children.some((ch) => ch.kind === 'text')
      const altText = node.kind === 'svg' || besideText || isGeneric(node.name) ? '' : lastSegment(node.name)
      const altTok = altText ? token(ctx, 'attr', 'imageAlt', altText) : null
      const alt: Attrs = altTok ? { ':alt': altTok } : { alt: altText }
      // An icon the hover look swaps: the other one waits, hidden, next to it.
      const swap = ctx.swaps?.get(node.id)
      const swapUrl = swap && (swap.node.kind === 'image' || swap.node.kind === 'svg') ? ctx.assets[swap.node.asset] : undefined
      const swapTok = swapUrl ? token(ctx, 'attr', 'hoverImage', swapUrl) : null
      const swapSrc: Attrs = swapTok ? { ':src': swapTok } : { src: swapUrl ?? '' }
      // Photos go through @nuxt/image: WebP in the sizes the designs draw them at, lazy below the
      // first screen. Icons stay plain <img>.
      // (A GIF stays as it is: WebP would lose its animation.)
      const photo = node.kind === 'image' && !/\.(svg|gif)$/.test(url)
      const tag = photo ? 'NuxtImg' : 'img'
      const fetch: Attrs = photo ? photoAttrs(node, alts, ctx) : {}
      // An icon in one token color: a mask of its shape painted with the color, so it follows the
      // color's light/dark values like text does (an <img> keeps the colors it was exported with).
      const tint = node.kind === 'svg' && node.color?.token && node.color.name && !swapUrl ? node.color.name : ''
      const display = (cls: string[]) => (cls.some((k) => /^(block|inline|flex|grid|hidden|contents)/.test(k)) ? [] : ['block'])
      const imgs = (cls: string[], at: Attrs) =>
        tint
          ? [
              `<span${attrs({ cls: [...display(cls), ...cls.filter((k) => !k.startsWith('object-')), `bg-${tint}`, `mask-[url(${srcTok ?? url})]`, 'mask-contain', 'mask-center', 'mask-no-repeat'] }, { ...at, 'aria-hidden': 'true' })} />`,
            ]
          : swapUrl
            ? [
                `<${tag}${attrs({ cls: [...cls, `${swap!.variant}:hidden`] }, { ...at, ...src, ...alt, ...fetch })} />`,
                `<${tag}${attrs({ cls: [...cls.filter((k) => k !== 'block'), 'hidden', `${swap!.variant}:block`] }, { ...swapSrc, ...alt, ...fetch })} />`,
              ]
            : [`<${tag}${attrs({ cls }, { ...at, ...src, ...alt, ...fetch })} />`]
      if (!node.link)
        return imgs(c.cls, idAttr)
          .map((l) => pad + l)
          .join('\n')

      // Linked image: the link takes the box, the image fills it. Icon links get a name for screen readers.
      const cl = clickable(node.link, ctx, { stop: insideLink })
      const fit = c.cls.filter((x) => x.startsWith('object-'))
      const wrapper = withPointer({ ...c, cls: c.cls.filter((x) => !x.startsWith('object-')) })
      const labelText = linkLabel(node, node.link)
      const labelTok = token(ctx, 'attr', 'label', labelText)
      const label: Attrs = labelTok ? { ':aria-label': labelTok } : { 'aria-label': labelText }
      return [
        `${pad}<${cl.tag}${attrs(wrapper, { ...idAttr, ...cl.attrs, ...label })}>`,
        ...imgs(['block', 'size-full', ...fit], {}).map((l) => pad + INDENT + l),
        `${pad}</${cl.tag}>`,
      ].join('\n')
    }

    case 'text':
      return pad + renderText(node, c, ctx, insideLink, idAttr, opts)
  }
}

// WebP, `sizes` from the widths the designs draw the image at ("392px lg:520px"; @nuxt/image takes
// the Tailwind breakpoints), and `loading="lazy"` unless it's on the first screen of its page.
function photoAttrs(node: IRNode, alts: Alt[], ctx: RenderContext): Attrs {
  let last = Math.round(node.width)
  const widths = [`${last}px`]
  for (const a of alts) {
    const w = Math.round(a.node.width)
    if (w !== last) widths.push(`${ctx.bps[a.i]}:${w}px`)
    last = w
  }
  const sizes = widths.join(' ')
  const loading = [node, ...alts.map((a) => a.node)].some((n) => ctx.eager?.has(n.id)) ? 'eager' : 'lazy'
  const sizesTok = token(ctx, 'attr', 'sizes', sizes)
  const loadingTok = token(ctx, 'attr', 'loading', loading)
  return {
    format: 'webp',
    ...(sizesTok ? { ':sizes': sizesTok } : { sizes }),
    ...(loadingTok ? { ':loading': loadingTok } : loading === 'lazy' ? { loading } : {}),
  }
}

// "While hovering / pressing → Change to": what the variant changes becomes hover:/active: classes
// on the layer and group-hover:/group-active: on the layers inside it (pure CSS, like the prototype).
// Layers are paired by position; other text or another icon in the variant is shown in its place.
// ponytail: an unnamed group; hover components nested in hover components would react to the outer one.
function stateClasses(node: IRBox, parent: IRBox | null, ctx: RenderContext, parentBleed: boolean) {
  const own = (n: IRNode, p: IRBox | null, bleed: boolean) => [
    ...nodeClasses(n, p, ctx, bleed).cls,
    ...(n.kind === 'text' && n.spans.length ? textClasses(n.spans[0].style, false) : []),
  ]
  const add = (id: string, cls: string[]) => ctx.extra.set(id, [...new Set([...(ctx.extra.get(id) ?? []), ...cls])])
  // A button inside a hoverable card: its layers follow the button only (group/button), while the
  // card's look uses the plain group. Plain group-hover: would react to any hovered ancestor.
  const group = ctx.nestedHover?.has(node.id) ? `/${slugify(lastSegment(node.name)) || 'item'}` : ''
  let inner = false
  for (const [state, prefix] of [
    [node.hover, 'hover'],
    [node.press, 'active'],
  ] as const) {
    if (!state) continue
    const animated = state.duration || state.delay || state.leaveDelay
    const timing = animated ? ['transition', `duration-${state.duration ?? 0}`, ...(state.easing ? [easeClass(state.easing)] : [])] : []
    const pair = (a: IRNode, b: IRNode, pa: IRBox | null, pb: IRBox | null, root: boolean) => {
      const before = own(a, pa, root && parentBleed)
      const variant = root ? prefix : `group-${prefix}${group}`
      const diff = mergeClasses(before, own(b, pb, root && parentBleed), variant).slice(before.length)
      if (diff.length) {
        // A delay in the hover look holds the change; the plain one holds the way back.
        const delays = [
          ...(state.delay ? [`${variant}:delay-${state.delay}`] : []),
          ...(state.leaveDelay ? [`delay-${state.leaveDelay}`] : []),
        ]
        add(a.id, [...diff, ...timing, ...delays])
        if (!root) inner = true
      }
      // Other words or another icon: both are in the page, the variant shows one or the other.
      // ponytail: one swap per layer (hover wins over press); both would need three-way toggling
      if (!ctx.swaps?.has(a.id) && swapsContent(a, b)) {
        ctx.swaps ??= new Map()
        ctx.swaps.set(a.id, { variant, node: b })
        if (!root) inner = true
      }
      if (!root && a.kind === 'box' && (a.hover || a.press)) {
        ctx.nestedHover ??= new Set()
        ctx.nestedHover.add(a.id)
      }
      if (a.kind === 'box' && b.kind === 'box')
        a.children.forEach((c, i) => {
          const d = b.children[i]
          if (d && d.kind === c.kind) pair(c, d, a, b, false)
        })
    }
    pair(node, state.node, parent, parent, true)
  }
  if (inner) add(node.id, [`group${group}`])
}

const plainText = (n: IRText) => n.spans.map((s) => s.text).join('')
const swapsContent = (a: IRNode, b: IRNode) =>
  (a.kind === 'text' && b.kind === 'text' && a.spans.length === 1 && plainText(a) !== plainText(b)) ||
  ((a.kind === 'image' || a.kind === 'svg') && (b.kind === 'image' || b.kind === 'svg') && a.asset !== b.asset)

// Children of a box merged across designs: paired across the designs' children; the unpaired
// ones are rendered for their own widths only.
function renderAligned(self: Alt, alts: Alt[], depth: number, ctx: RenderContext, insideLink: boolean): string[] {
  const boxes: (Alt | undefined)[] = ctx.bps.map((_, i) => [self, ...alts].find((v) => v.i === i))
  const rows = alignAll(
    boxes.map((b) => (b ? (b.node as IRBox).children : undefined)),
    ctx.assets,
  )
  const inner = boxes.map((b) => b && { box: b.node as IRBox, bleed: isBleed(b.node, b.parent, b.parentBleed, ctx.root !== 'overlay') })
  return rows.map((row) =>
    renderVariants(
      row.map((n, i) => (n ? { node: n, parent: inner[i]!.box, parentBleed: inner[i]!.bleed, i } : undefined)),
      depth,
      ctx,
      insideLink,
    ),
  )
}

function renderText(node: IRText, c: Classes, ctx: RenderContext, insideLink: boolean, idAttr: Attrs, opts: NodeOptions = {}): string {
  const tag = opts.tag ?? textTag(node, ctx)
  const before = opts.prepend ?? ''
  // Responsive: the same text in wider designs may have its own size, weight, color…
  const spanCls = (i: number) => {
    const wider = (opts.alts ?? []).flatMap((a) => {
      const span = a.node.kind === 'text' ? a.node.spans[i] : undefined
      return span ? [{ style: span.style, bp: ctx.bps[a.i] }] : []
    })
    const all = [{ style: node.spans[i].style, bp: '' }, ...wider]
    // A text style token only when every design uses one: a token's line height can't be undone by
    // a later leading-* class, so mixed designs keep the plain values (the look stays exact).
    // (Either all text styles or all steps of the type scale: a weight class would override a style's own.)
    const named = all.every((d) => d.style.textName && !d.style.textWeight === !all[0].style.textWeight)
    return withoutBodyFont(mergeChain(all.map((d) => ({ cls: textClasses(d.style, named), bp: d.bp }))), ctx)
  }

  if (node.spans.length === 1) {
    const [span] = node.spans
    const own: Classes = { ...c, cls: [...c.cls, ...spanCls(0)] }
    // Text from a prop: line breaks arrive as "\n", so keep them visible.
    // A layer named after its text (Figma's default) gives no name: "text", not the words of one copy.
    const name = lastSegment(node.name)
    const tok = token(ctx, 'text', span.text.trim().toLowerCase().startsWith(name.toLowerCase()) ? 'text' : name, span.text)
    // Auto-width text keeps not wrapping: "pre" instead of "nowrap", never both (the later one wins).
    if (tok) {
      const nowrap = own.cls.includes('whitespace-nowrap')
      own.cls = own.cls.map((k) => (k.endsWith('whitespace-nowrap') ? k.replace(/whitespace-nowrap$/, 'whitespace-pre') : k))
      if (!nowrap) own.cls.push('whitespace-pre-line')
    }
    const shown = tok ?? textBody(span.text)
    // Other words in the hover look: both are in the element, the variant shows one or the other.
    const swap = ctx.swaps?.get(node.id)
    const body =
      before +
      (swap?.node.kind === 'text'
        ? `<span class="${swap.variant}:hidden">${shown}</span><span class="hidden ${swap.variant}:inline">${token(ctx, 'text', 'hoverText', plainText(swap.node)) ?? textBody(plainText(swap.node))}</span>`
        : shown)
    const link = node.link ?? span.style.link
    if (!link) return `<${tag}${attrs(own, idAttr)}>${body}</${tag}>`
    const cl = clickable(link, ctx, { stop: insideLink })
    // A paragraph simply becomes the link; a heading keeps its tag and wraps the link.
    if (tag === 'p') return `<${cl.tag}${attrs(withPointer(own), { ...idAttr, ...cl.attrs })}>${body}</${cl.tag}>`
    return `<${tag}${attrs(own, idAttr)}><${cl.tag}${attrs({ cls: ['cursor-pointer'] }, cl.attrs)}>${body}</${cl.tag}></${tag}>`
  }

  const hasSpanLinks = node.spans.some((s) => s.style.link)
  const cl = node.link ? clickable(node.link, ctx, { asHandler: hasSpanLinks, stop: insideLink }) : null
  const inner = node.spans
    .map((span, i) => {
      const l = span.style.link
      if (!l) return `<span${attrs({ cls: spanCls(i) })}>${textBody(span.text)}</span>`
      const sc = clickable(l, ctx, { stop: insideLink || !!cl })
      return `<${sc.tag}${attrs({ cls: [...spanCls(i), 'cursor-pointer'] }, sc.attrs)}>${textBody(span.text)}</${sc.tag}>`
    })
    .join('')
  if (!cl) return `<${tag}${attrs(c, idAttr)}>${before}${inner}</${tag}>`
  return `<${cl.tag}${attrs(withPointer(c), { ...idAttr, ...cl.attrs })}>${inner}</${cl.tag}>`
}

// A layer name that says nothing about it: Figma's own ("Vector 3") or a generic one ("Icon").
const isGeneric = (name: string) => {
  const last = lastSegment(name)
  return isDefaultName(last) || /^(icon|image|img|picture|button|btn|link|shape)(\s+\d+)?$/i.test(last)
}

// An icon link's name for screen readers: its layer name or, when that says nothing, where it goes
// ("Cart", "Menu open", "youtube.com").
function linkLabel(node: IRNode, link: IRLink): string {
  if (link.type === 'scheme') return link.scheme === 'dark' ? 'Dark mode' : 'Light mode'
  if (!isGeneric(node.name)) return lastSegment(node.name)
  const words = (s: string) => {
    const w = s
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[\s\-_—–]+/g, ' ')
      .trim()
      .toLowerCase()
    return w.charAt(0).toUpperCase() + w.slice(1)
  }
  if (link.type === 'page') return words(link.route === '/' ? 'home' : (link.route.split('/').pop() ?? ''))
  if (link.type === 'overlay') return words(lastSegment(link.overlay))
  if (link.type === 'url') return /^[a-z]+:\/\/(?:www\.)?([^/:?#]+)/i.exec(link.url)?.[1] ?? link.url
  if (link.type === 'back') return 'Back'
  if (link.type === 'close') return 'Close'
  return lastSegment(node.name)
}

function lastSegment(name: string): string {
  const parts = name.split('/')
  return parts[parts.length - 1].trim()
}

// ponytail: heading levels by font size; semantic hints from layer names can refine this later.
const textSize = (n: IRText) => Math.max(...n.spans.map((s) => s.style.size))

function textTag(node: IRText, ctx: RenderContext): string {
  if (node === ctx.h1) return 'h1'
  const level = ctx.headings?.get(node)
  if (level) return `h${level}`
  const size = textSize(node)
  if (size < 24) return 'p'
  // No level is skipped: without a 32px+ heading on the page, 24px+ ones are the h2s.
  return size >= 32 || !ctx.bigHeadings ? 'h2' : 'h3'
}

// The levels as textTag gives them, read in page order: a heading is never more than one level
// below the one before it (a 30px title right after the h1 is an h2, not an h3).
export function headingLevels(root: IRNode, h1: IRText | null, big: boolean): Map<IRText, number> {
  const levels = new Map<IRText, number>()
  let last = 1
  const walk = (n: IRNode) => {
    if (n.kind !== 'text') return childNodes(n).forEach(walk)
    if (n === h1) last = 1
    else if (textSize(n) >= 24) {
      last = Math.min(textSize(n) >= 32 || !big ? 2 : 3, last + 1)
      levels.set(n, last)
    }
  }
  walk(root)
  return levels
}

// Whether the page has a 32px+ text besides its h1.
export function hasBigHeadings(root: IRNode, h1: IRText | null): boolean {
  const walk = (n: IRNode): boolean => (n.kind === 'text' ? n !== h1 && textSize(n) >= 32 : childNodes(n).some(walk))
  return walk(root)
}
