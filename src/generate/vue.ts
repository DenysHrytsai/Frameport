// IR page -> Vue single-file component (Nuxt page). Pure.

import type { IRBox, IRLink, IRNode, IRPage, IRText, IRTextSpan, IRWarning } from '../ir.ts'
import { type ClassContext, type Classes, isBleed, nodeClasses, textClasses } from './tailwind.ts'

interface RenderContext extends ClassContext {
  warnings: IRWarning[]
  h1: IRText | null // the single <h1> of the page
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

export function renderPage(page: IRPage, ctx: ClassContext & { warnings: IRWarning[] }): string {
  const rc: RenderContext = { ...ctx, h1: largestText(page.root) }
  return [
    '<script setup lang="ts">',
    `useHead({ title: ${JSON.stringify(page.title)} })`,
    '</script>',
    '',
    '<template>',
    renderNode(page.root, null, 1, rc),
    '</template>',
    '',
  ].join('\n')
}

// ---------- links ----------

interface Clickable {
  tag: string
  attrs: Attrs
}

// How a clicked element is rendered:
//  - normally a real link/button: <NuxtLink>, <a>, <button> (keyboard and screen readers for free)
//  - asHandler: a <div> with a click handler, used when the element contains other links,
//    because links can't be nested in HTML. Inner links then stop the click from bubbling.
export function clickable(link: IRLink, { asHandler = false, stop = false } = {}): Clickable {
  const click = stop ? '@click.stop' : '@click'
  if (asHandler) {
    const action =
      link.type === 'back'
        ? '$router.back()'
        : link.type === 'page'
          ? `navigateTo('${link.route}')`
          : `navigateTo(${JSON.stringify(link.url)}, { external: true${link.newTab ? ", open: { target: '_blank' }" : ''} })`
    return { tag: 'div', attrs: { role: link.type === 'back' ? 'button' : 'link', tabindex: '0', [click]: action, '@keydown.enter': action } }
  }
  const stopAttr: Attrs = stop ? { '@click.stop': null } : {}
  if (link.type === 'page') return { tag: 'NuxtLink', attrs: { to: link.route, ...stopAttr } }
  if (link.type === 'back') return { tag: 'button', attrs: { type: 'button', [click]: '$router.back()' } }
  return { tag: 'a', attrs: { href: link.url, ...(link.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}), ...stopAttr } }
}

function containsLink(n: IRNode): boolean {
  if (n.link) return true
  if (n.kind === 'text') return n.spans.some((s) => s.style.link)
  return n.kind === 'box' && n.children.some(containsLink)
}

const withPointer = (c: Classes): Classes => ({ ...c, cls: [...c.cls, 'cursor-pointer'] })

// ---------- nodes ----------

function renderNode(node: IRNode, parent: IRBox | null, depth: number, ctx: RenderContext, parentBleed = false, insideLink = false): string {
  const pad = INDENT.repeat(depth)
  const c = nodeClasses(node, parent, ctx, parentBleed)

  switch (node.kind) {
    case 'box': {
      const hasInnerLinks = node.children.some(containsLink)
      const click = node.link ? clickable(node.link, { asHandler: hasInnerLinks, stop: insideLink }) : null
      const tag = click?.tag ?? 'div'
      const open = `${pad}<${tag}${attrs(click ? withPointer(c) : c, click?.attrs)}`
      if (!node.children.length) return `${open} />`
      const bleed = isBleed(node, parent, parentBleed)
      const children = node.children.map((child) => renderNode(child, node, depth + 1, ctx, bleed, insideLink || !!node.link))
      return [`${open}>`, ...children, `${pad}</${tag}>`].join('\n')
    }

    case 'image':
    case 'svg': {
      const src = ctx.assets[node.asset]
      if (!src) {
        ctx.warnings.push({ nodeId: node.id, nodeName: node.name, message: 'Asset is missing; rendered as a placeholder.' })
        return `${pad}<div${attrs({ ...c, cls: [...c.cls, 'bg-[#d4d4d8]'] })} />`
      }
      // Icons are decorative by default; images get their layer name as alt text.
      const alt = node.kind === 'svg' ? '' : altText(node.name)
      if (!node.link) return `${pad}<img${attrs(c, { src, alt })} />`

      // Linked image: the link takes the box, the image fills it. Icon links get a name for screen readers.
      const click = clickable(node.link, { stop: insideLink })
      const fit = c.cls.filter((x) => x.startsWith('object-'))
      const wrapper = withPointer({ ...c, cls: c.cls.filter((x) => !x.startsWith('object-')) })
      return [
        `${pad}<${click.tag}${attrs(wrapper, { ...click.attrs, 'aria-label': altText(node.name) })}>`,
        `${pad}${INDENT}<img${attrs({ cls: ['block', 'size-full', ...fit] }, { src, alt })} />`,
        `${pad}</${click.tag}>`,
      ].join('\n')
    }

    case 'text':
      return pad + renderText(node, c, ctx, insideLink)
  }
}

function renderText(node: IRText, c: Classes, ctx: RenderContext, insideLink: boolean): string {
  const tag = textTag(node, ctx)

  if (node.spans.length === 1) {
    const [span] = node.spans
    const own = { ...c, cls: [...c.cls, ...textClasses(span.style)] }
    const link = node.link ?? span.style.link
    if (!link) return `<${tag}${attrs(own)}>${spanBody(span)}</${tag}>`
    const click = clickable(link, { stop: insideLink })
    // A paragraph simply becomes the link; a heading keeps its tag and wraps the link.
    if (tag === 'p') return `<${click.tag}${attrs(withPointer(own), click.attrs)}>${spanBody(span)}</${click.tag}>`
    return `<${tag}${attrs(own)}><${click.tag}${attrs({ cls: ['cursor-pointer'] }, click.attrs)}>${spanBody(span)}</${click.tag}></${tag}>`
  }

  const hasSpanLinks = node.spans.some((s) => s.style.link)
  const click = node.link ? clickable(node.link, { asHandler: hasSpanLinks, stop: insideLink }) : null
  const inner = node.spans
    .map((span) => {
      const l = span.style.link
      if (!l) return `<span${attrs({ cls: textClasses(span.style) })}>${spanBody(span)}</span>`
      const sc = clickable(l, { stop: insideLink || !!click })
      return `<${sc.tag}${attrs({ cls: [...textClasses(span.style), 'cursor-pointer'] }, sc.attrs)}>${spanBody(span)}</${sc.tag}>`
    })
    .join('')
  if (!click) return `<${tag}${attrs(c)}>${inner}</${tag}>`
  return `<${click.tag}${attrs(withPointer(c), click.attrs)}>${inner}</${click.tag}>`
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
    } else if (n.kind === 'box') n.children.forEach(walk)
  }
  walk(root)
  return best
}
