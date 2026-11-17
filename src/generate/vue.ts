// IR page -> Vue single-file component (Nuxt page). Pure.

import type { IRBox, IRNode, IRPage, IRText, IRTextSpan, IRWarning } from '../ir.ts'
import { type ClassContext, type Classes, isBleed, nodeClasses, textClasses } from './tailwind.ts'

interface RenderContext extends ClassContext {
  warnings: IRWarning[]
  h1: IRText | null // the single <h1> of the page
}

const INDENT = '  '

// Escapes text for a Vue template; braces too, so "{{" is never read as interpolation.
export function escapeText(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/{/g, '&#123;')
    .replace(/}/g, '&#125;')
}

const escapeAttr = (s: string) => escapeText(s).replace(/"/g, '&quot;')

function attrs(c: Classes, extra: Record<string, string> = {}): string {
  const list = Object.entries(extra).map(([k, v]) => `${k}="${escapeAttr(v)}"`)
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

function renderNode(node: IRNode, parent: IRBox | null, depth: number, ctx: RenderContext, parentBleed = false): string {
  const pad = INDENT.repeat(depth)
  const c = nodeClasses(node, parent, ctx, parentBleed)

  switch (node.kind) {
    case 'box': {
      if (!node.children.length) return `${pad}<div${attrs(c)} />`
      const bleed = isBleed(node, parent, parentBleed)
      const children = node.children.map((child) => renderNode(child, node, depth + 1, ctx, bleed))
      return [`${pad}<div${attrs(c)}>`, ...children, `${pad}</div>`].join('\n')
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
      return `${pad}<img${attrs(c, { src, alt })} />`
    }

    case 'text': {
      const tag = textTag(node, ctx)
      if (node.spans.length === 1) {
        const [span] = node.spans
        const single: Classes = { ...c, cls: [...c.cls, ...textClasses(span.style)] }
        const body = spanBody(span)
        if (span.style.href) return `${pad}<${tag}${attrs(single)}><a${linkAttrs(span.style.href)}>${body}</a></${tag}>`
        return `${pad}<${tag}${attrs(single)}>${body}</${tag}>`
      }
      const inner = node.spans
        .map((span) => {
          const el = span.style.href ? 'a' : 'span'
          const extra: Record<string, string> = span.style.href ? { href: span.style.href, target: '_blank', rel: 'noopener' } : {}
          return `<${el}${attrs({ cls: textClasses(span.style) }, extra)}>${spanBody(span)}</${el}>`
        })
        .join('')
      return `${pad}<${tag}${attrs(c)}>${inner}</${tag}>`
    }
  }
}

const linkAttrs = (href: string) => ` href="${escapeAttr(href)}" target="_blank" rel="noopener"`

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
