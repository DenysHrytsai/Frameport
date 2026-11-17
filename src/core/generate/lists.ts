// Lists, items and collections from the notation (docs/notation.md): data fields come from layer
// names, a list renders its first item as a v-for template over mock data or a collection. Pure.

import { childNodes, type IRBox, type IRNode, type IRRole } from '../ir.ts'
import { fieldName } from '../notation.ts'
import { pascal } from '../slug.ts'
import { escapeJs } from './markup.ts'
import type { RenderAt, RenderContext } from './vue.ts'

export interface Field {
  key: string
  kind: 'text' | 'image' | 'link'
  id: string // the layer it comes from
  value: string
}

export interface ListSpec {
  name: string // "products"
  typeName: string // "Product"
  getter: string // "getProducts"
  keys: string[] // fields that differ between items (the rest stay in the template)
  rows: Record<string, string>[]
}

// Spec of everything data-related in the design, computed before rendering.
export interface DataSpec {
  lists: Map<string, ListSpec> // lists backed by mock data
  collections: Set<string> // names filled by button:add:<name> & co.
  searches: Set<string> // lists filtered by a search:<name> input
}

const lastSegment = (name: string) => {
  const parts = name.split('/')
  return parts[parts.length - 1].trim()
}

const textOf = (n: IRNode) => (n.kind === 'text' ? n.spans.map((s) => s.text).join('') : '')

// An item's data: texts, images and links, keyed by layer name (last segment, camelCase).
export function itemFields(item: IRNode, assets: Record<string, string>): Field[] {
  const out: Field[] = []
  const used = new Set<string>()
  const add = (base: string, kind: Field['kind'], id: string, value: string) => {
    let key = base
    for (let i = 2; used.has(key); i++) key = `${base}${i}`
    used.add(key)
    out.push({ key, kind, id, value })
  }
  const walk = (n: IRNode) => {
    if (n !== item && n.role) return // buttons, counters, nested lists…: behavior, not data
    if (n.link?.type === 'page') add('to', 'link', n.id, n.link.route)
    else if (n.link?.type === 'url') add('href', 'link', n.id, n.link.url)
    if (n.kind === 'text') add(fieldName(lastSegment(n.name)) || 'text', 'text', n.id, textOf(n))
    else if (n.kind === 'image') add(fieldName(lastSegment(n.name)) || 'image', 'image', n.id, assets[n.asset] ?? '')
    childNodes(n).forEach(walk)
  }
  walk(item)
  return out
}

// Values of another item for the first item's fields: by key, else by position among fields of
// the same kind (layer names often carry content, like "Image / Blue shirt").
function matchValues(first: Field[], other: Field[]): Record<string, string> {
  const byKey = new Map(other.map((f) => [f.key, f]))
  const row: Record<string, string> = {}
  const seen: Record<string, number> = {}
  for (const f of first) {
    const i = (seen[f.kind] ?? -1) + 1
    seen[f.kind] = i
    row[f.key] = (byKey.get(f.key) ?? other.filter((o) => o.kind === f.kind)[i])?.value ?? ''
  }
  return row
}

const singular = (s: string) => (s.length > 3 && s.endsWith('s') ? s.slice(0, -1) : `${s}Item`)

export function listSpec(list: IRBox, name: string, assets: Record<string, string>): ListSpec {
  const items = list.children
  const first = itemFields(items[0], assets)
  const rows = items.map((it, i) =>
    i === 0 ? Object.fromEntries(first.map((f) => [f.key, f.value])) : matchValues(first, itemFields(it, assets)),
  )
  // With two or more items, a field equal everywhere ("View product →") is template, not data.
  const keys = first.map((f) => f.key).filter((k) => rows.length < 2 || rows.some((r) => r[k] !== rows[0][k]))
  const plural = pascal(name, 'Items')
  return {
    name,
    typeName: pascal(singular(fieldName(name)), 'Item'),
    getter: `get${plural}`,
    keys,
    rows: rows.map((r) => Object.fromEntries(keys.map((k) => [k, r[k]]))),
  }
}

// ---------- rendering ----------

type DataRole = Exclude<IRRole, { type: 'form' | 'field' | 'error' | 'submit' | 'state' | 'search' }>

// Which field identifies an item in a collection: the first text that differs between items.
function keyField(fields: Field[], dynamic: string[]): string {
  return (fields.find((f) => f.kind === 'text' && dynamic.includes(f.key)) ?? fields.find((f) => f.kind === 'text'))?.key ?? 'key'
}

// Binds the template item's layers to `item.<field>` while its markup is written.
function withBinding<T>(ctx: RenderContext, entries: [string, { expr: string; number?: boolean }][], run: () => T): T {
  const saved = entries.map(([id]) => [id, ctx.bind.get(id)] as const)
  entries.forEach(([id, b]) => ctx.bind.set(id, b))
  try {
    return run()
  } finally {
    saved.forEach(([id, b]) => (b ? ctx.bind.set(id, b) : ctx.bind.delete(id)))
  }
}

function renderList(node: IRBox, name: string, parent: IRBox | null, depth: number, ctx: RenderContext, at: RenderAt): string | null {
  if (!node.children.length) return null
  const first = node.children[0]
  const fields = itemFields(first, ctx.assets)
  const collection = ctx.data.collections.has(name)
  const spec = ctx.data.lists.get(name)
  const dynamic = collection ? fields.map((f) => f.key) : (spec?.keys ?? [])

  let source: string
  if (collection) {
    ctx.collections.add(name)
    source = `${name}.items`
  } else {
    ctx.lists.add(name)
    source = ctx.data.searches.has(name) ? `${name}Filtered` : name
  }

  const binding: [string, { expr: string; number?: boolean }][] = fields
    .filter((f) => dynamic.includes(f.key))
    .map((f) => [f.kind === 'link' ? `link:${f.id}` : f.id, { expr: `item.${f.key}` }])
  if (collection) {
    // A text named "quantity" in a collection row shows the item's quantity.
    const walk = (n: IRNode) => {
      if (n.kind === 'text' && fieldName(lastSegment(n.name)) === 'quantity') binding.push([n.id, { expr: 'item.quantity', number: true }])
      childNodes(n).forEach(walk)
    }
    walk(first)
  }

  const listItem = { keyExpr: collection ? 'item.key' : `item.${keyField(fields, dynamic)}`, collection: collection ? name : undefined }
  const registry = ctx.registry
  const outerItem = ctx.listItem
  ctx.registry = undefined // the template item must not turn into a reusable component
  ctx.replace.set(first.id, (n, p, d) => {
    ctx.replace.delete(n.id)
    ctx.listItem = listItem
    try {
      return withBinding(ctx, binding, () => at(n, p, d, { attrs: { 'v-for': `(item, i) in ${source}`, ':key': 'i' } }))
    } finally {
      ctx.listItem = outerItem
    }
  })
  for (const other of node.children.slice(1)) ctx.replace.set(other.id, () => '')
  try {
    return at(node, parent, depth, { attrs: collection ? { 'v-if': `${name}.items.length` } : {} })
  } finally {
    node.children.forEach((c) => ctx.replace.delete(c.id))
    ctx.registry = registry
  }
}

// The object a button:add puts into a collection.
function recordExpr(ctx: RenderContext): string | null {
  if (ctx.listItem && !ctx.listItem.collection) return `{ ...item, key: ${ctx.listItem.keyExpr} }`
  return ctx.itemRecord?.expr ?? null
}

function keyExpr(ctx: RenderContext): string | null {
  return ctx.listItem?.keyExpr ?? ctx.itemRecord?.keyExpr ?? null
}

export function renderDataRole(
  node: IRNode,
  role: DataRole,
  parent: IRBox | null,
  depth: number,
  ctx: RenderContext,
  at: RenderAt,
): string | null {
  switch (role.type) {
    case 'list':
      return node.kind === 'box' ? renderList(node, role.name, parent, depth, ctx, at) : null

    case 'item': {
      // Buttons inside act on this item; its data is fixed (the layers' current content).
      const fields = itemFields(node, ctx.assets)
      const key = keyField(fields, [])
      const obj = fields.map((f) => `${f.key}: ${escapeJs(f.value)}`).join(', ')
      const outer = ctx.itemRecord
      ctx.itemRecord = {
        expr: `{ key: ${escapeJs(fields.find((f) => f.key === key)?.value ?? node.name)}${obj ? `, ${obj}` : ''} }`,
        keyExpr: escapeJs(fields.find((f) => f.key === key)?.value ?? node.name),
      }
      try {
        return at(node, parent, depth)
      } finally {
        ctx.itemRecord = outer
      }
    }

    case 'count':
    case 'total': {
      ctx.collections.add(role.name)
      const expr = role.type === 'count' ? `${role.name}.count` : `formatAmount(${role.name}.total)`
      const text = node.kind === 'text' ? node : null
      if (!text) return null
      return withBinding(ctx, [[text.id, { expr, number: true }]], () => at(node, parent, depth))
    }

    case 'empty':
      ctx.collections.add(role.collection)
      return at(node, parent, depth, { attrs: { 'v-if': `!${role.collection}.items.length` } })

    case 'action': {
      let call: string | null
      if (role.action === 'prev' || role.action === 'next') {
        ctx.usesSlide = true
        call = `slide('${role.target}', ${role.action === 'next' ? 1 : -1})`
      } else {
        ctx.collections.add(role.target)
        const arg = role.action === 'add' ? recordExpr(ctx) : keyExpr(ctx)
        call = arg ? `${role.target}.${role.action}(${arg})` : null // reported by notationWarnings()
      }
      if (!call) return null
      // Then the prototype's own action, e.g. "add to cart, then open the cart".
      const go = node.link?.type === 'page' ? `; navigateTo('${node.link.route}')` : ''
      const click = ctx.listItem || ctx.itemRecord ? '@click.stop' : '@click'
      return at({ ...node, link: undefined }, parent, depth, {
        tag: 'button',
        cls: ['cursor-pointer'],
        attrs: { type: 'button', [click]: `${call}${go}` },
      })
    }

    case 'carousel':
      // Native scroll snapping; prev/next buttons scroll by most of the visible width.
      return at(node, parent, depth, {
        attrs: { id: `carousel-${role.name}` },
        cls: ['overflow-x-auto', 'snap-x', 'snap-mandatory', '*:snap-start', '*:shrink-0', '[scrollbar-width:none]'],
      })

    default:
      return null // search: an input, rendered by forms.ts
  }
}

export const SLIDE_HELPER = [
  'const slide = (name: string, dir: number) => {',
  // biome-ignore lint/suspicious/noTemplateCurlyInString: this is generated code, the template literal is meant for it.
  '  const el = document.getElementById(`carousel-${name}`)',
  "  el?.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' })",
  '}',
]
