// What a layer becomes in the generated code, in a few words and one line of code (plugin panel). Pure.

import { childNodes, type IRDocument, type IRLink, type IRNode, type IROverlay, type IRPage } from './ir.ts'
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
}

export type LayerIndex = Map<string, Entry>

export function indexLayers(doc: IRDocument): LayerIndex {
  const index: LayerIndex = new Map()
  const walk = (n: IRNode, e: Omit<Entry, 'node'>) => {
    // First seen wins: a layer can appear in two states of a switch.
    if (!index.has(n.id)) index.set(n.id, { node: n, ...e })
    for (const c of childNodes(n)) walk(c, { ...e, parent: n })
  }
  for (const page of doc.pages) walk(page.root, { parent: null, page })
  for (const overlay of doc.overlays ?? []) walk(overlay.root, { parent: null, overlay })
  return index
}

const short = (s: string, max = 32) => (s.length > max ? `${s.slice(0, max - 1)}…` : s)
const textOf = (n: IRNode) => (n.kind === 'text' ? n.spans.map((s) => s.text).join('') : '')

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
    case 'scheme':
      return {
        becomes: 'Theme button',
        code: `<button @click="setScheme('${link.scheme}')">`,
        rows: [['Switches to', `${link.scheme} mode`]],
      }
  }
}

function layoutText(n: IRNode): string {
  if (n.kind !== 'box') return ''
  if (!n.layout) return n.children.length ? 'No auto layout, positioned by hand' : 'Shape'
  const l = n.layout
  if (l.grid) return `Grid auto layout, ${l.grid.cols.length} × ${l.grid.rows.length}${l.gap ? `, gap ${l.gap}` : ''}`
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
      case 'field': {
        const code = r.control === 'textarea' ? `<textarea name="${r.name}">` : `<input type="${r.inputType ?? 'text'}" name="${r.name}">`
        return { becomes: `Text field ${r.name}`, code, rows: notation }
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
      return { becomes: 'Image', code: '<NuxtImg src="/images/…" format="webp">', rows: [['Fit', n.fit]] }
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
          : n.layout?.grid
            ? `<div class="grid grid-cols-${n.layout.grid.cols.length}">`
            : n.layout
              ? `<div class="flex${n.layout.direction === 'col' ? ' flex-col' : ''}">`
              : '<div class="relative">',
        rows: [['Layout', layoutText(n)]],
      }
    }
  }
}
