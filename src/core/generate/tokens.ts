// Color tokens: colors that come from Figma color variables or styles get their designer's name
// in the code (bg-primary) and one definition in @theme. The values stay exactly as designed. Pure.

import type { IRDocument, IRNode } from '../ir.ts'
import { slugify } from '../slug.ts'

// "Colors/Brand/Primary 500" -> "brand-primary-500": the group word "color(s)" says nothing in --color-*.
export function colorName(figmaName: string): string {
  const words = figmaName
    .split('/')
    .map((s) => s.trim())
    .filter((s) => s && !/^colou?rs?$/i.test(s))
  return slugify(words.join(' ')) || 'color'
}

type Colored = { color: string; token?: string }

// Every place a color can come from a token, including hover/press variants.
function colored(n: IRNode, visit: (c: Colored, set: (name: string) => void) => void) {
  for (const p of n.style.fills ?? []) if (p.type === 'solid') visit(p, (name) => (p.name = name))
  const border = n.style.border
  if (border) visit(border, (name) => (border.name = name))
  if (n.kind === 'text') {
    for (const s of n.spans) {
      const style = s.style
      if (style.color) visit({ color: style.color, token: style.colorToken }, (name) => (style.colorName = name))
    }
  }
  if (n.kind === 'box') {
    n.children.forEach((c) => colored(c, visit))
    if (n.hover) colored(n.hover.node, visit)
    if (n.press) colored(n.press.node, visit)
  }
  if (n.kind === 'switch') n.states.forEach((s) => colored(s, visit))
}

// A deep copy, so naming doesn't touch the caller's IR.
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v))

// Names the token colors of the document (a copy) and returns the @theme entries.
// A token used with different values (variable modes: light/dark, mobile/desktop) keeps its name
// for the value used most; its other values stay as plain values, so nothing looks different.
export function nameColors(doc: IRDocument): { doc: IRDocument; theme: [string, string][] } {
  const tokens = doc.tokens ?? {}
  if (!Object.keys(tokens).length) return { doc, theme: [] }
  const out = copy(doc)
  const roots: IRNode[] = [...out.pages.map((p) => p.root), ...(out.overlays ?? []).map((o) => o.root)]

  // Uses of each Figma name, per value.
  const uses = new Map<string, Map<string, number>>()
  for (const root of roots) {
    colored(root, (c) => {
      const name = c.token && tokens[c.token]
      if (!name) return
      const values = uses.get(name) ?? new Map<string, number>()
      values.set(c.color, (values.get(c.color) ?? 0) + 1)
      uses.set(name, values)
    })
  }

  // CSS names, unique; each with the value it stands for.
  const css = new Map<string, { name: string; value: string }>()
  const taken = new Set<string>()
  for (const [figmaName, values] of [...uses].sort(([a], [b]) => a.localeCompare(b))) {
    const value = [...values].sort((a, b) => b[1] - a[1])[0][0]
    const base = colorName(figmaName)
    let name = base
    for (let i = 2; taken.has(name); i++) name = `${base}-${i}`
    taken.add(name)
    css.set(figmaName, { name, value })
  }

  for (const root of roots) {
    colored(root, (c, set) => {
      const t = c.token && css.get(tokens[c.token] ?? '')
      if (t && t.value === c.color) set(t.name)
    })
  }
  return { doc: out, theme: [...css.values()].map((t) => [t.name, t.value]) }
}
