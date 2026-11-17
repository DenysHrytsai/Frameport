// IR page/overlay -> Vue single-file component. Pure.

import { childNodes, type IRBox, type IRLink, type IRNode, type IROverlay, type IRPage, type IRText, type IRTextSpan, type IRWarning } from '../ir.ts'
import { slugify } from '../slug.ts'
import { type ClassContext, type Classes, isBleed, nodeClasses, textClasses } from './tailwind.ts'

interface RenderContext extends ClassContext {
  warnings: IRWarning[]
  h1: IRText | null // the single <h1> of the page
  scope: 'page' | 'overlay' // overlay actions call the page (emit) or set its state directly
  anchors: Map<string, string> // node id -> element id, for "Scroll to" targets
  states: Set<string> // variant switch keys used in this file
  opened: Set<string> // overlays opened from this file
}

// Attribute value null = bare attribute (e.g. "@click.stop").
type Attrs = Record<string, string | null>

const INDENT = '  '

// Escapes template text; braces too, so "{{" is never read as interpolation.
export function escapeText(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/{/g, '&#123;')
    .replace(/}/g, '&#125;')
}

// Attribute values are never interpolated, so braces stay (directive expressions need them).
const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function attrs(c: Classes, extra: Attrs = {}): string {
  const list = Object.entries(extra).map(([k, v]) => (v === null ? k : `${k}="${escapeAttr(v)}"`))
  if (c.cls.length) list.push(`class="${c.cls.join(' ')}"`)
  if (c.style) list.push(`style="${escapeAttr(c.style)}"`)
  return list.length ? ` ${list.join(' ')}` : ''
}

// ---------- files ----------

function context(base: ClassContext & { warnings: IRWarning[] }, root: IRBox, scope: RenderContext['scope']): RenderContext {
  return {
    ...base,
    root: scope,
    scope,
    h1: scope === 'page' ? largestText(root) : null,
    anchors: anchorsFor(root),
    states: new Set(),
    opened: new Set(),
  }
}

// `let` refs for every variant switch used in the file.
const stateRefs = (ctx: RenderContext) => [...ctx.states].sort().map((key) => `const ${key} = ref(0)`)

export function renderPage(
  page: IRPage,
  base: ClassContext & { warnings: IRWarning[]; overlays?: IROverlay[] },
): string {
  const ctx = context(base, page.root, 'page')
  const body = renderNode(page.root, null, 1, ctx)

  // Overlays this page can open: directly, or from inside another overlay ("Swap overlay").
  const overlays = base.overlays ?? []
  const mounted = new Set(ctx.opened)
  for (const name of mounted) {
    const o = overlays.find((x) => x.name === name)
    if (o) for (const next of overlaysOpenedBy(o.root)) mounted.add(next)
  }
  const mounts = [...mounted].map(
    (name) => `${INDENT}<Overlays${name} v-if="overlay === '${name}'" @close="overlay = null" @open="overlay = $event" />`,
  )

  const script = [`useHead({ title: ${JSON.stringify(page.title)} })`, ...stateRefs(ctx)]
  if (mounts.length) script.push('const overlay = ref<string | null>(null)')

  // Overlays are mounted at the end of the page root (a page must keep a single root element).
  const template = mounts.length ? insertBeforeLastLine(body, mounts.map((m) => INDENT + m)) : body
  return ['<script setup lang="ts">', ...script, '</script>', '', '<template>', template, '</template>', ''].join('\n')
}

// An overlay: teleported to <body>, fixed over the page, closes on Esc (and on backdrop click if set).
export function renderOverlay(overlay: IROverlay, base: ClassContext & { warnings: IRWarning[] }): string {
  const ctx = context(base, overlay.root, 'overlay')
  const content = renderNode(overlay.root, null, 3, ctx)
  const backdrop: Attrs = { 'aria-hidden': 'true' }
  if (overlay.closeOnOutside) backdrop['@click'] = "emit('close')"
  const backdropCls = ['absolute', 'inset-0', ...(overlay.backdrop ? [`bg-[${overlay.backdrop}]`] : [])]

  return [
    '<script setup lang="ts">',
    "const emit = defineEmits<{ close: []; open: [name: string] }>()",
    "const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') emit('close') }",
    "onMounted(() => window.addEventListener('keydown', onKey))",
    "onBeforeUnmount(() => window.removeEventListener('keydown', onKey))",
    ...stateRefs(ctx),
    '</script>',
    '',
    '<template>',
    `${INDENT}<Teleport to="body">`,
    `${INDENT.repeat(2)}<div${attrs({ cls: ['fixed', 'inset-0', 'z-50', 'flex', ...POSITION[overlay.position]] }, { role: 'dialog', 'aria-modal': 'true' })}>`,
    `${INDENT.repeat(3)}<div${attrs({ cls: backdropCls }, backdrop)} />`,
    content,
    `${INDENT.repeat(2)}</div>`,
    `${INDENT}</Teleport>`,
    '</template>',
    '',
  ].join('\n')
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

function insertBeforeLastLine(block: string, lines: string[]): string {
  const all = block.split('\n')
  if (all.length < 2) return block // a self-closing root has nowhere to put children
  return [...all.slice(0, -1), ...lines, all[all.length - 1]].join('\n')
}

// ---------- links ----------

interface Clickable {
  tag: string
  attrs: Attrs
}

// The JS a click runs, for links that aren't navigation.
function action(link: IRLink, scope: RenderContext['scope']): string {
  switch (link.type) {
    case 'back':
      return '$router.back()'
    case 'page':
      return `navigateTo('${link.route}')`
    case 'url':
      return `navigateTo(${JSON.stringify(link.url)}, { external: true${link.newTab ? ", open: { target: '_blank' }" : ''} })`
    case 'overlay':
      return scope === 'page' ? `overlay = '${link.overlay}'` : `$emit('open', '${link.overlay}')`
    case 'close':
      return scope === 'page' ? 'overlay = null' : "$emit('close')"
    case 'state':
      return `${link.key} = ${link.value}`
    case 'scroll':
      return `navigateTo('#${link.target}')` // only reached as a handler; target is already an anchor id
  }
}

// How a clicked element is rendered:
//  - normally a real link/button: <NuxtLink>, <a>, <button> (keyboard and screen readers for free)
//  - asHandler: a <div> with a click handler, used when the element contains other links,
//    because links can't be nested in HTML. Inner links then stop the click from bubbling.
export function clickable(link: IRLink, { asHandler = false, stop = false, scope = 'page' as RenderContext['scope'] } = {}): Clickable {
  const click = stop ? '@click.stop' : '@click'
  if (asHandler) {
    const run = action(link, scope)
    const role = link.type === 'page' || link.type === 'url' || link.type === 'scroll' ? 'link' : 'button'
    return { tag: 'div', attrs: { role, tabindex: '0', [click]: run, '@keydown.enter': run } }
  }
  const stopAttr: Attrs = stop ? { '@click.stop': null } : {}
  if (link.type === 'page') return { tag: 'NuxtLink', attrs: { to: link.route, ...stopAttr } }
  if (link.type === 'scroll') return { tag: 'a', attrs: { href: `#${link.target}`, ...stopAttr } }
  if (link.type === 'url') {
    return { tag: 'a', attrs: { href: link.url, ...(link.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}), ...stopAttr } }
  }
  return { tag: 'button', attrs: { type: 'button', [click]: action(link, scope) } }
}

function containsLink(n: IRNode): boolean {
  if (n.link) return true
  if (n.kind === 'text') return n.spans.some((s) => s.style.link)
  return childNodes(n).some(containsLink)
}

const withPointer = (c: Classes): Classes => ({ ...c, cls: [...c.cls, 'cursor-pointer'] })

// Resolve link details that depend on the file being rendered.
function resolve(link: IRLink, ctx: RenderContext): IRLink {
  if (link.type === 'overlay') ctx.opened.add(link.overlay)
  if (link.type === 'state') ctx.states.add(link.key)
  if (link.type === 'scroll') return { type: 'scroll', target: ctx.anchors.get(link.target) ?? link.target }
  return link
}

function click(link: IRLink, ctx: RenderContext, opts: { asHandler?: boolean; stop?: boolean } = {}): Clickable {
  return clickable(resolve(link, ctx), { ...opts, scope: ctx.scope })
}

// ---------- scroll anchors ----------

function scrollTargets(n: IRNode, out: Set<string>) {
  if (n.link?.type === 'scroll') out.add(n.link.target)
  if (n.kind === 'text') for (const s of n.spans) if (s.style.link?.type === 'scroll') out.add(s.style.link.target)
  childNodes(n).forEach((c) => scrollTargets(c, out))
}

// Readable, unique element ids for every "Scroll to" target in the tree.
function anchorsFor(root: IRBox): Map<string, string> {
  const targets = new Set<string>()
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

// ---------- nodes ----------

function renderNode(node: IRNode, parent: IRBox | null, depth: number, ctx: RenderContext, parentBleed = false, insideLink = false): string {
  const pad = INDENT.repeat(depth)

  if (node.kind === 'switch') {
    ctx.states.add(node.key)
    return node.states
      .map((state, i) => {
        const cond = i === 0 ? `v-if="${node.key} === 0"` : `v-else-if="${node.key} === ${i}"`
        return [`${pad}<template ${cond}>`, renderNode(state, parent, depth + 1, ctx, parentBleed, insideLink), `${pad}</template>`].join('\n')
      })
      .join('\n')
  }

  const c = nodeClasses(node, parent, ctx, parentBleed)
  const anchor = ctx.anchors.get(node.id)
  const idAttr: Attrs = anchor ? { id: anchor } : {}

  switch (node.kind) {
    case 'box': {
      const hasInnerLinks = node.children.some(containsLink)
      const cl = node.link ? click(node.link, ctx, { asHandler: hasInnerLinks, stop: insideLink }) : null
      const tag = cl?.tag ?? 'div'
      const open = `${pad}<${tag}${attrs(cl ? withPointer(c) : c, { ...idAttr, ...cl?.attrs })}`
      if (!node.children.length) return `${open} />`
      const bleed = isBleed(node, parent, parentBleed, ctx.root !== 'overlay')
      const children = node.children.map((child) => renderNode(child, node, depth + 1, ctx, bleed, insideLink || !!node.link))
      return [`${open}>`, ...children, `${pad}</${tag}>`].join('\n')
    }

    case 'image':
    case 'svg': {
      const src = ctx.assets[node.asset]
      if (!src) {
        ctx.warnings.push({ nodeId: node.id, nodeName: node.name, message: 'Asset is missing; rendered as a placeholder.' })
        return `${pad}<div${attrs({ ...c, cls: [...c.cls, 'bg-[#d4d4d8]'] }, idAttr)} />`
      }
      // Icons are decorative by default; images get their layer name as alt text.
      const alt = node.kind === 'svg' ? '' : altText(node.name)
      if (!node.link) return `${pad}<img${attrs(c, { ...idAttr, src, alt })} />`

      // Linked image: the link takes the box, the image fills it. Icon links get a name for screen readers.
      const cl = click(node.link, ctx, { stop: insideLink })
      const fit = c.cls.filter((x) => x.startsWith('object-'))
      const wrapper = withPointer({ ...c, cls: c.cls.filter((x) => !x.startsWith('object-')) })
      return [
        `${pad}<${cl.tag}${attrs(wrapper, { ...idAttr, ...cl.attrs, 'aria-label': altText(node.name) })}>`,
        `${pad}${INDENT}<img${attrs({ cls: ['block', 'size-full', ...fit] }, { src, alt })} />`,
        `${pad}</${cl.tag}>`,
      ].join('\n')
    }

    case 'text':
      return pad + renderText(node, c, ctx, insideLink, idAttr)
  }
}

function renderText(node: IRText, c: Classes, ctx: RenderContext, insideLink: boolean, idAttr: Attrs): string {
  const tag = textTag(node, ctx)

  if (node.spans.length === 1) {
    const [span] = node.spans
    const own = { ...c, cls: [...c.cls, ...textClasses(span.style)] }
    const link = node.link ?? span.style.link
    if (!link) return `<${tag}${attrs(own, idAttr)}>${spanBody(span)}</${tag}>`
    const cl = click(link, ctx, { stop: insideLink })
    // A paragraph simply becomes the link; a heading keeps its tag and wraps the link.
    if (tag === 'p') return `<${cl.tag}${attrs(withPointer(own), { ...idAttr, ...cl.attrs })}>${spanBody(span)}</${cl.tag}>`
    return `<${tag}${attrs(own, idAttr)}><${cl.tag}${attrs({ cls: ['cursor-pointer'] }, cl.attrs)}>${spanBody(span)}</${cl.tag}></${tag}>`
  }

  const hasSpanLinks = node.spans.some((s) => s.style.link)
  const cl = node.link ? click(node.link, ctx, { asHandler: hasSpanLinks, stop: insideLink }) : null
  const inner = node.spans
    .map((span) => {
      const l = span.style.link
      if (!l) return `<span${attrs({ cls: textClasses(span.style) })}>${spanBody(span)}</span>`
      const sc = click(l, ctx, { stop: insideLink || !!cl })
      return `<${sc.tag}${attrs({ cls: [...textClasses(span.style), 'cursor-pointer'] }, sc.attrs)}>${spanBody(span)}</${sc.tag}>`
    })
    .join('')
  if (!cl) return `<${tag}${attrs(c, idAttr)}>${inner}</${tag}>`
  return `<${cl.tag}${attrs(withPointer(c), { ...idAttr, ...cl.attrs })}>${inner}</${cl.tag}>`
}

// Figma line breaks: "\n" and the Unicode line separator (U+2028).
const LINE_BREAK = new RegExp('\\r?\\n|\\u2028', 'g')

function spanBody(span: IRTextSpan): string {
  return escapeText(span.text).replace(LINE_BREAK, '<br />')
}

function altText(name: string): string {
  const parts = name.split('/')
  return parts[parts.length - 1].trim()
}

// ponytail: heading levels by font size; semantic hints from layer names can refine this later.
function textTag(node: IRText, ctx: RenderContext): string {
  if (node === ctx.h1) return 'h1'
  const size = Math.max(...node.spans.map((s) => s.style.size))
  return size >= 32 ? 'h2' : size >= 24 ? 'h3' : 'p'
}

function largestText(root: IRBox): IRText | null {
  let best: IRText | null = null
  let bestSize = 0
  const walk = (n: IRNode) => {
    if (n.kind === 'text') {
      const size = Math.max(...n.spans.map((s) => s.style.size))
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

// Overlay names opened by links anywhere in the tree.
export function overlaysOpenedBy(root: IRNode): string[] {
  const out = new Set<string>()
  const walk = (n: IRNode) => {
    if (n.link?.type === 'overlay') out.add(n.link.overlay)
    if (n.kind === 'text') for (const s of n.spans) if (s.style.link?.type === 'overlay') out.add(s.style.link.overlay)
    childNodes(n).forEach(walk)
  }
  walk(root)
  return [...out]
}
