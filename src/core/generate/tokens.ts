// Color tokens: colors that come from Figma color variables or styles get their designer's name
// in the code (bg-primary) and one definition in @theme. The values stay exactly as designed. Pure.

import type { IRDocument, IRNode, IRTextStyle } from '../ir.ts'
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

// Every text style, including hover/press variants.
function texts(n: IRNode, visit: (style: IRTextStyle) => void) {
  if (n.kind === 'text') n.spans.forEach((s) => visit(s.style))
  if (n.kind === 'box') {
    n.children.forEach((c) => texts(c, visit))
    if (n.hover) texts(n.hover.node, visit)
    if (n.press) texts(n.press.node, visit)
  }
  if (n.kind === 'switch') n.states.forEach((s) => texts(s, visit))
}

// What a text style token stands for (the family stays a font-* class of its own).
export interface TextToken {
  size: number
  lineHeight: IRTextStyle['lineHeight']
  letterSpacing: IRTextStyle['letterSpacing']
  weight: number
}
const textValue = (s: IRTextStyle) =>
  JSON.stringify({ size: s.size, lineHeight: s.lineHeight, letterSpacing: s.letterSpacing, weight: s.weight } satisfies TextToken)

type Uses = Map<string, Map<string, number>> // Figma name -> value -> uses

const count = (uses: Uses, name: string, value: string) => {
  const values = uses.get(name) ?? new Map<string, number>()
  values.set(value, (values.get(value) ?? 0) + 1)
  uses.set(name, values)
}

// CSS names, unique, each with the value it stands for: the value used most. A token used with
// different values (variable modes: light/dark, mobile/desktop) keeps its name for that value; its
// other values stay plain values, so nothing looks different.
function cssNames(uses: Uses, taken: Set<string>): Map<string, { name: string; value: string }> {
  const out = new Map<string, { name: string; value: string }>()
  for (const [figmaName, values] of [...uses].sort(([a], [b]) => a.localeCompare(b))) {
    const value = [...values].sort((a, b) => b[1] - a[1])[0][0]
    const base = colorName(figmaName)
    let name = base
    for (let i = 2; taken.has(name); i++) name = `${base}-${i}`
    taken.add(name)
    out.set(figmaName, { name, value })
  }
  return out
}

// Names the token colors and text styles of the document (a copy); returns the @theme entries.
export function nameTokens(doc: IRDocument): { doc: IRDocument; colors: [string, string][]; textStyles: [string, TextToken][] } {
  const tokens = doc.tokens ?? {}
  if (!Object.keys(tokens).length) return { doc, colors: [], textStyles: [] }
  const out = copy(doc)
  const roots: IRNode[] = [...out.pages.map((p) => p.root), ...(out.overlays ?? []).map((o) => o.root)]

  const colorUses: Uses = new Map()
  const textUses: Uses = new Map()
  for (const root of roots) {
    colored(root, (c) => {
      const name = c.token && tokens[c.token]
      if (name) count(colorUses, name, c.color)
    })
    texts(root, (s) => {
      const name = s.textToken && tokens[s.textToken]
      if (name) count(textUses, name, textValue(s))
    })
  }

  // One namespace: text-<name> is a color or a text style, never both.
  const taken = new Set<string>()
  const colors = cssNames(colorUses, taken)
  const textStyles = cssNames(textUses, taken)

  for (const root of roots) {
    colored(root, (c, set) => {
      const t = c.token && colors.get(tokens[c.token] ?? '')
      if (t && t.value === c.color) set(t.name)
    })
    texts(root, (s) => {
      const t = s.textToken && textStyles.get(tokens[s.textToken] ?? '')
      if (t && t.value === textValue(s)) s.textName = t.name
    })
  }
  return {
    doc: out,
    colors: [...colors.values()].map((t) => [t.name, t.value]),
    textStyles: [...textStyles.values()].map((t) => [t.name, JSON.parse(t.value) as TextToken]),
  }
}
