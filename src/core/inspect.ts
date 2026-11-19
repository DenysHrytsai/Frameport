// What a layer becomes in the generated code, in a few words and one line of code (plugin panel). Pure.

import { childNodes, type FieldRules, type IRDocument, type IRLink, type IRNode, type IROverlay, type IRPage } from './ir.ts'
import { slugify } from './slug.ts'

export interface LayerInfo {
  becomes: string // "Submit button"
  code: string // '<button type="submit">'
  rows: [string, string][] // label, value
}

interface Entry {
  node: IRNode
  parent: IRNode | null
  page?: IRPage
  overlay?: IROverlay
  form?: string // the enclosing form:… name
}

export type LayerIndex = Map<string, Entry>

export function indexLayers(doc: IRDocument): LayerIndex {
  const index: LayerIndex = new Map()
  const walk = (n: IRNode, e: Omit<Entry, 'node'>) => {
    // First seen wins: a layer can appear in two states of a switch.
    if (!index.has(n.id)) index.set(n.id, { node: n, ...e })
    const form = n.role?.type === 'form' ? n.role.name : e.form
    for (const c of childNodes(n)) walk(c, { ...e, parent: n, form })
  }
  for (const page of doc.pages) walk(page.root, { parent: null, page })
  for (const overlay of doc.overlays ?? []) walk(overlay.root, { parent: null, overlay })
  return index
}

const short = (s: string, max = 32) => (s.length > max ? `${s.slice(0, max - 1)}…` : s)
const textOf = (n: IRNode) => (n.kind === 'text' ? n.spans.map((s) => s.text).join('') : '')

function inputCode(control: string, name: string, rules: FieldRules): string {
  const req = rules.required ? ' required' : ''
  if (control === 'select') return `<select name="${name}"${req}>`
  if (control === 'textarea') return `<textarea name="${name}"${req}>`
  if (control === 'checkbox') return `<input type="checkbox" name="${name}"${req}>`
  if (control === 'radio') return `<input type="radio" name="${name}">`
  return `<input type="${rules.type ?? 'text'}" name="${name}"${req}>`
}

function ruleText(rules: FieldRules): string {
  const parts: string[] = []
  if (rules.required) parts.push('required')
  if (rules.type) parts.push(rules.type)
  if (rules.min !== undefined) parts.push(`min ${rules.min}`)
  if (rules.max !== undefined) parts.push(`max ${rules.max}`)
  if (rules.options) parts.push(`${rules.options.length} options`)
  return parts.join(', ') || 'none'
}

function linkInfo(link: IRLink): LayerInfo {
  switch (link.type) {
    case 'page':
      return { becomes: 'Link', code: `<NuxtLink to="${link.route}">`, rows: [['Goes to', link.route]] }
    case 'url':
      return {
        becomes: 'External link',
        code: `<a href="${short(link.url, 40)}">`,
        rows: [['Opens', link.newTab ? 'in a new tab' : 'in this tab']],
      }
    case 'back':
      return { becomes: 'Back button', code: '<button @click="$router.back()">', rows: [] }
    case 'overlay':
      return { becomes: 'Button', code: `<button @click="overlay = '${link.overlay}'">`, rows: [['Opens overlay', link.overlay]] }
    case 'close':
      return { becomes: 'Close button', code: '<button @click="overlay = null">', rows: [] }
    case 'scroll':
      return { becomes: 'Anchor link', code: '<a href="#…">', rows: [['Scrolls to', 'a section on this page']] }
    case 'state':
      return {
        becomes: 'Variant button',
        code: `<button @click="${link.key} = ${link.value}">`,
        rows: [['Shows', `variant ${link.value + 1}`]],
      }
  }
}

function layoutText(n: IRNode): string {
  if (n.kind !== 'box') return ''
  if (!n.layout) return n.children.length ? 'No auto layout, positioned by hand' : 'Shape'
  const l = n.layout
  return `Auto layout, ${l.direction === 'row' ? 'horizontal' : 'vertical'}${l.gap ? `, gap ${l.gap}` : ''}`
}

export function describeLayer(e: Entry): LayerInfo {
  const n = e.node
  const r = n.role
  const notation: [string, string][] = r ? [['Notation', short(n.name, 36)]] : []

  // The frame itself: a page or an overlay.
  if (!e.parent && e.page) {
    const file = e.page.route === '/' ? 'index' : e.page.route.slice(1)
    return {
      becomes: `Page ${e.page.route}`,
      code: `app/pages/${file}.vue`,
      rows: [
        ['Design', e.page.breakpoint],
        ['Sections', String(childNodes(n).length)],
      ],
    }
  }
  if (!e.parent && e.overlay) {
    return {
      becomes: `Overlay ${e.overlay.name}`,
      code: `app/components/overlays/${e.overlay.name}.vue`,
      rows: [['Position', e.overlay.position]],
    }
  }

  if (r) {
    switch (r.type) {
      case 'form':
        return { becomes: `Form ${r.name}`, code: '<form @submit.prevent>', rows: [...notation, ['Data type', `types/${r.name}.ts`]] }
      case 'field':
        return {
          becomes: `Form field ${r.name}`,
          code: inputCode(r.control, r.name, r.rules),
          rows: [...notation, ['Form', e.form ?? 'none'], ['Rules', ruleText(r.rules)]],
        }
      case 'error':
        return {
          becomes: 'Error message',
          code: `<p v-if="errors.${r.field}">`,
          rows: [...notation, ['Shown when', `${r.field} is invalid`]],
        }
      case 'submit': {
        const after = n.link?.type === 'page' ? n.link.route : 'stays on the page'
        return {
          becomes: 'Submit button',
          code: '<button type="submit">',
          rows: [
            ['Sends form', e.form ?? 'none'],
            ['On success', after],
          ],
        }
      }
      case 'state':
        return { becomes: `${r.state === 'success' ? 'Success' : 'Error'} state`, code: `v-if="status === '${r.state}'"`, rows: notation }
      case 'list':
        return {
          becomes: `List ${r.name}`,
          code: `v-for="item in ${r.name}"`,
          rows: [...notation, ['Items drawn', String(childNodes(n).length)]],
        }
      case 'item':
        return { becomes: 'Item', code: `{ key, … }`, rows: [...notation, ['Used by', 'buttons inside it']] }
      case 'count':
        return { becomes: 'Counter', code: `{{ ${r.name}.count }}`, rows: notation }
      case 'total':
        return { becomes: 'Total', code: `{{ formatAmount(${r.name}.total) }}`, rows: notation }
      case 'empty':
        return { becomes: 'Empty state', code: `v-if="!${r.collection}.items.length"`, rows: notation }
      case 'search':
        return {
          becomes: 'Search field',
          code: `<input type="search" v-model="${r.name}Query">`,
          rows: [...notation, ['Filters', `list ${r.name}`]],
        }
      case 'carousel':
        return { becomes: 'Carousel', code: `<div id="carousel-${r.name}">`, rows: [...notation, ['Slides', String(childNodes(n).length)]] }
      case 'action': {
        const call = r.action === 'prev' || r.action === 'next' ? `slide('${r.target}')` : `${r.target}.${r.action}(…)`
        return { becomes: 'Button', code: `<button @click="${call}">`, rows: notation }
      }
      case 'scroll':
        return { becomes: 'Link to a section', code: `<a href="#${slugify(r.target)}">`, rows: [...notation, ['Scrolls to', r.target]] }
    }
  }

  if (n.link) {
    const info = linkInfo(n.link)
    return { ...info, rows: [...info.rows, ...(n.kind === 'box' ? ([['Layout', layoutText(n)]] as [string, string][]) : [])] }
  }

  switch (n.kind) {
    case 'text': {
      const s = n.spans[0]?.style
      return { becomes: 'Text', code: `<p>${short(textOf(n), 24)}</p>`, rows: s ? [['Font', `${s.family} ${s.weight}, ${s.size}px`]] : [] }
    }
    case 'image':
      return { becomes: 'Image', code: '<img src="/images/…">', rows: [['Fit', n.fit]] }
    case 'svg':
      return { becomes: 'Icon', code: '<img src="/icons/….svg">', rows: [['Format', 'SVG']] }
    case 'switch':
      return { becomes: 'Variant switch', code: `v-if="${n.key} === …"`, rows: [['States', String(n.states.length)]] }
    case 'box': {
      const section = !!e.parent && !e.parent.link && e.page && e.parent === e.page.root
      return {
        becomes: section ? 'Section' : n.component ? `Instance of ${short(n.component, 24)}` : 'Container',
        code: section
          ? '<section>'
          : n.layout
            ? `<div class="flex${n.layout.direction === 'col' ? ' flex-col' : ''}">`
            : '<div class="relative">',
        rows: [['Layout', layoutText(n)]],
      }
    }
  }
}
