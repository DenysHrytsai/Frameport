// Color tokens: colors that come from Figma color variables or styles get their designer's name
// in the code (bg-primary) and one definition in @theme; colors used often without one get a name
// for what they're used for (text-ink, bg-surface). The values stay exactly as designed. Pure.

import type { IRDocument, IRNode, IRTextStyle } from '../ir.ts'
import { slugify } from '../slug.ts'
import { isRule, num } from './tailwind.ts'

// "Colors/Brand/Primary 500" -> "brand-primary-500": the group word "color(s)" says nothing in --color-*.
export function colorName(figmaName: string): string {
  const words = figmaName
    .split('/')
    .map((s) => s.trim())
    .filter((s) => s && !/^colou?rs?$/i.test(s))
  return slugify(words.join(' ')) || 'color'
}

type Colored = { color: string; token?: string; name?: string }
type Role = 'text' | 'fill' | 'border'

// Every place a color can come from a token, including hover/press variants.
function colored(n: IRNode, visit: (c: Colored, set: (name: string) => void, role: Role) => void) {
  // (A divider line is drawn as a border: generate/vue.ts.)
  const fill: Role = isRule(n) ? 'border' : 'fill'
  for (const p of n.style.fills ?? []) if (p.type === 'solid') visit(p, (name) => (p.name = name), fill)
  const border = n.style.border
  if (border) visit(border, (name) => (border.name = name), 'border')
  if (n.kind === 'text') {
    for (const s of n.spans) {
      const style = s.style
      if (style.color)
        visit({ color: style.color, token: style.colorToken, name: style.colorName }, (name) => (style.colorName = name), 'text')
    }
  }
  const icon = n.kind === 'svg' ? n.color : undefined
  if (icon) visit(icon, (name) => (icon.name = name), 'text')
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
  weight?: number // (a step of a type scale has none: the weight is a class)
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
// A group every name sits in ("Golubenko/H1", "Golubenko/Label") says nothing either: text-h1.
function cssNames(uses: Uses, taken: Set<string>): Map<string, { name: string; value: string }> {
  const out = new Map<string, { name: string; value: string }>()
  const paths = [...uses.keys()].map((n) => n.split('/').map((s) => s.trim().toLowerCase()))
  const grouped = paths.length > 1 && paths.every((p) => p.length > 1 && p[0] === paths[0][0])
  for (const [figmaName, values] of [...uses].sort(([a], [b]) => a.localeCompare(b))) {
    const value = [...values].sort((a, b) => b[1] - a[1])[0][0]
    const base = colorName(grouped ? figmaName.split('/').slice(1).join('/') : figmaName)
    let name = base
    for (let i = 2; taken.has(name); i++) name = `${base}-${i}`
    taken.add(name)
    out.set(figmaName, { name, value })
  }
  return out
}

// A theme color: [name, value as drawn, its value in the other color scheme (light or dark)].
export type ThemeColor = [string, string, { scheme: 'light' | 'dark'; value: string }?]

// Names the token colors and text styles of the document (a copy); returns the @theme entries.
export function nameTokens(doc: IRDocument): { doc: IRDocument; colors: ThemeColor[]; textStyles: [string, TextToken][] } {
  const tokens = doc.tokens ?? {}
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
  const plain = plainColors(roots, colors, taken)
  const plainStyles = plainTexts(roots, textStyles, taken)
  // A variable with light and dark modes: the design draws one, the other follows the screen's setting.
  const other = new Map<string, ThemeColor[2]>()
  for (const [ref, s] of Object.entries(doc.schemes ?? {})) {
    const t = colors.get(tokens[ref] ?? '')
    if (t?.value === s.light) other.set(t.name, { scheme: 'dark', value: s.dark })
    else if (t?.value === s.dark) other.set(t.name, { scheme: 'light', value: s.light })
  }
  return {
    doc: out,
    colors: [
      ...[...colors.values()].map((t): ThemeColor => (other.has(t.name) ? [t.name, t.value, other.get(t.name)] : [t.name, t.value])),
      ...plain,
    ],
    textStyles: [...[...textStyles.values()].map((t): [string, TextToken] => [t.name, JSON.parse(t.value)]), ...plainStyles],
  }
}

// Text drawn without a text style: a type scale, one step per size used often, holding that size's
// most used line height and tracking (its weight stays a class: font-bold). The most used size is body,
// bigger ones h1…h6 (largest first), smaller ones small, caption, tiny; a longer scale than HTML's
// headings is named by size (text-56). Text of that size with another line height or tracking keeps
// its plain values. Returns the new @theme entries.
function plainTexts(roots: IRNode[], named: Map<string, { name: string; value: string }>, taken: Set<string>): [string, TextToken][] {
  const step = (s: IRTextStyle) => JSON.stringify({ size: s.size, lineHeight: s.lineHeight, letterSpacing: s.letterSpacing })
  const sizes = new Map<number, Map<string, number>>() // size -> step -> uses
  for (const root of roots)
    texts(root, (s) => {
      if (s.textName) return
      const steps = sizes.get(s.size) ?? new Map<string, number>()
      steps.set(step(s), (steps.get(step(s)) ?? 0) + 1)
      sizes.set(s.size, steps)
    })
  const total = (steps: Map<string, number>) => [...steps.values()].reduce((a, b) => a + b, 0)
  const often = [...sizes].filter(([, steps]) => total(steps) >= MIN_USES)
  if (!often.length) return []
  const body = often.reduce((a, b) => (total(b[1]) > total(a[1]) ? b : a))[0]
  const smaller = ['small', 'caption', 'tiny']
  const names = new Map<string, string>()
  const theme: [string, TextToken][] = []
  const bigger = often.filter(([size]) => size > body).sort((a, b) => b[0] - a[0])
  const below = often.filter(([size]) => size < body).sort((a, b) => b[0] - a[0])
  const bySize = bigger.length > 6 || below.length > smaller.length
  const ranked: [string, Map<string, number>][] = bySize
    ? [...bigger, ...often.filter(([size]) => size === body), ...below].map(([size, steps]) => [num(size).replace('.', '-'), steps])
    : [
        ...bigger.map(([, steps], i): [string, Map<string, number>] => [`h${i + 1}`, steps]),
        ['body', often.find(([size]) => size === body)![1]],
        ...below.map(([, steps], i): [string, Map<string, number>] => [smaller[i], steps]),
      ]
  for (const [base, steps] of ranked) {
    const value = [...steps].sort((a, b) => b[1] - a[1])[0][0]
    let name = base
    for (let i = 2; taken.has(name); i++) name = `${base}-${i}`
    taken.add(name)
    names.set(value, name)
    theme.push([name, JSON.parse(value)])
  }
  for (const root of roots)
    texts(root, (s) => {
      const name = !s.textName && names.get(step(s))
      if (name) Object.assign(s, { textName: name, textWeight: true })
    })
  return theme
}

const ROLE_NAMES: Record<Role, string> = { text: 'ink', fill: 'surface', border: 'line' }
const BUILT_IN: Record<string, string> = { '#ffffff': 'white', '#000000': 'black' } // Tailwind's own
const MIN_USES = 3 // a color used once or twice is a one-off, not part of the palette

// Colors drawn without a variable or style. Used often, they get a name for what they mostly color
// (ink: text, surface: backgrounds, line: borders), numbered by use (ink, ink-2…); a value a token
// already has takes its name. Returns the new @theme entries.
function plainColors(roots: IRNode[], named: Map<string, { name: string; value: string }>, taken: Set<string>): [string, string][] {
  const uses = new Map<string, Map<Role, number>>()
  for (const root of roots) {
    colored(root, (c, _, role) => {
      if (c.name) return
      const roles = uses.get(c.color) ?? new Map<Role, number>()
      roles.set(role, (roles.get(role) ?? 0) + 1)
      uses.set(c.color, roles)
    })
  }
  const total = (roles: Map<Role, number>) => [...roles.values()].reduce((a, b) => a + b, 0)
  const byValue = new Map([...named.values()].map((t) => [t.value, t.name]))
  const names = new Map<string, string>()
  const theme: [string, string][] = []
  for (const [color, roles] of [...uses].sort((a, b) => total(b[1]) - total(a[1]))) {
    const known = byValue.get(color) ?? BUILT_IN[color.toLowerCase()]
    if (known) names.set(color, known)
    if (known || total(roles) < MIN_USES) continue
    const base = ROLE_NAMES[[...roles].sort((a, b) => b[1] - a[1])[0][0]]
    let name = base
    for (let i = 2; taken.has(name); i++) name = `${base}-${i}`
    taken.add(name)
    names.set(color, name)
    theme.push([name, color])
  }
  for (const root of roots) {
    colored(root, (c, set) => {
      const name = !c.name && names.get(c.color)
      if (name) set(name)
    })
  }
  return theme
}
