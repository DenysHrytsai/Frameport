// Responsive merge of a page's designs for several widths ("Mobile / Page", "Tablet / Page", "Desktop / Page").
//
// The narrowest design is the base; each wider one comes in through a breakpoint prefix (md:, lg:).
// Matching layers are rendered once with merged classes ("text-[32px] md:text-[48px] lg:text-[88px]");
// layers found in some designs only are hidden at the other widths. Matching goes by
// content (texts, images), because the designs rarely share layer names. Pure.

import { type Breakpoint, childNodes, type IRBox, type IRNode, type IRPage } from '../ir.ts'

// ---------- pages ----------

export interface ResponsivePage {
  route: string
  designs: IRPage[] // narrow to wide; designs[0] is the base (mobile first)
  bps: string[] // bps[i]: Tailwind breakpoint where designs[i] takes over ("" for the base)
}

export const widest = (rp: ResponsivePage) => rp.designs[rp.designs.length - 1]

const ORDER: Breakpoint[] = ['mobile', 'tablet', 'desktop']

// Standard Tailwind breakpoints.
const BREAKPOINTS: [string, number][] = [
  ['sm', 640],
  ['md', 768],
  ['lg', 1024],
  ['xl', 1280],
  ['2xl', 1536],
]

// Where the wide design takes over: the first standard breakpoint past the midpoint of the two widths.
export function breakpointFor(narrow: number, wide: number): string {
  const mid = (narrow + wide) / 2
  return (BREAKPOINTS.find(([, px]) => px >= mid) ?? BREAKPOINTS[BREAKPOINTS.length - 1])[0]
}

const TAKES_OVER: Record<Breakpoint, string> = { mobile: 'sm', tablet: 'md', desktop: 'lg' }

const bpIndex = (bp: string) => BREAKPOINTS.findIndex(([name]) => name === bp)

// One page per route, its designs ordered by width. Each design takes over at the breakpoint
// between it and the previous one. A design that would take over at the same breakpoint as
// the previous one (1280 and 1440 frames) has no room of its own: the wider one is kept.
export function pairPages(pages: IRPage[]): ResponsivePage[] {
  const byRoute = new Map<string, IRPage[]>()
  for (const p of pages) byRoute.set(p.route, [...(byRoute.get(p.route) ?? []), p])
  return [...byRoute.entries()].map(([route, list]) => {
    const sorted = [...list].sort((a, b) => ORDER.indexOf(a.breakpoint) - ORDER.indexOf(b.breakpoint) || a.root.width - b.root.width)
    const designs = [...sorted]
    for (;;) {
      // Tailwind's own split, which is also how designers size their frames: tablet from md (768px),
      // desktop from lg (1024px). Two designs of one kind split at the midpoint of their widths, and
      // so does a design that would take over at or below the previous one's width (desktop after a
      // 1024px iPad): each is shown at its own width.
      const bps = designs.map((d, i) => {
        if (!i) return ''
        const prev = designs[i - 1]
        const own = TAKES_OVER[d.breakpoint]
        return d.breakpoint !== prev.breakpoint && BREAKPOINTS[bpIndex(own)][1] > prev.root.width
          ? own
          : breakpointFor(prev.root.width, d.root.width)
      })
      const clash = bps.findIndex((bp, i) => i > 1 && bpIndex(bp) <= bpIndex(bps[i - 1]))
      if (clash < 0) return { route, designs, bps }
      designs.splice(clash - 1, 1)
    }
  })
}

// Every page a generated project uses (all designs of responsive pages).
export function usedPages(pages: IRPage[]): IRPage[] {
  return pairPages(pages).flatMap((p) => p.designs)
}

// Hides an element at the widths of the designs it isn't in: absent[i] for designs[i].
// Runs of absent designs share one class ("md:hidden" rather than "md:max-lg:hidden lg:hidden").
export function hiddenClasses(present: boolean[], bps: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < present.length; i++) {
    if (present[i]) continue
    let j = i
    while (j + 1 < present.length && !present[j + 1]) j++
    out.push(`${i > 0 ? `${bps[i]}:` : ''}${j + 1 < present.length ? `max-${bps[j + 1]}:` : ''}hidden`)
    i = j
  }
  return out
}

// ---------- matching ----------

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')
const textOf = (n: IRNode) => (n.kind === 'text' ? n.spans.map((s) => s.text).join('') : '')

function contents(n: IRNode, assets: Record<string, string>, out = { texts: new Set<string>(), images: new Set<string>() }) {
  if (n.kind === 'text') out.texts.add(norm(textOf(n)))
  if (n.kind === 'image' || n.kind === 'svg') out.images.add(assets[n.asset] ?? n.asset)
  childNodes(n).forEach((c) => contents(c, assets, out))
  return out
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return -1
  let both = 0
  for (const x of a) if (b.has(x)) both++
  return both / (a.size + b.size - both)
}

const stripName = (name: string) => norm(name.replace(/^\s*\d+\s*\/\s*/, ''))

// Words, so rewrapped or partly rewritten copy still matches ("НОСИ ТЕ,⏎ЩО…" ~ "Носи те, що…").
// (Latin + Cyrillic ranges instead of \p{L}: Figma's sandbox may lack Unicode property escapes.)
const words = (texts: Iterable<string>) =>
  new Set([...texts].flatMap((t) => t.toLowerCase().split(/[^a-z0-9À-ɏЀ-ӿ]+/)).filter((w) => w.length > 1))

const numberOf = (name: string) => /^\s*(\d+)\s*\//.exec(name)?.[1]
const nameWords = (name: string) => words([name.replace(/^\s*\d+\s*\/\s*/, '')])

// How likely two layers are the same thing drawn for two widths: 0..1.
export function similarity(a: IRNode, b: IRNode, assets: Record<string, string>): number {
  if (a.kind !== b.kind) return 0
  if (a.kind === 'text') return norm(textOf(a)) === norm(textOf(b)) ? 1 : 0
  if (a.kind === 'image' || a.kind === 'svg') {
    const same = (assets[a.asset] ?? a.asset) === (assets[(b as typeof a).asset] ?? (b as typeof a).asset)
    return same ? 1 : stripName(a.name) === stripName(b.name) ? 0.6 : 0.2
  }
  // Boxes: shared content, plus hints from the layer names ("03 / Catalog" ~ "03 / Catalog — Shirts").
  const ca = contents(a, assets)
  const cb = contents(b, assets)
  // A side without text is matched by its pictures, the other side's words counting as misses
  // (a gallery captioned in one design only still pairs; a gallery vs a text block doesn't).
  const all = (c: typeof ca) => new Set([...words(c.texts), ...c.images])
  const t = ca.texts.size && cb.texts.size ? jaccard(words(ca.texts), words(cb.texts)) : jaccard(all(ca), all(cb))
  const content = Math.max(0, t)
  const named = Math.max(0, jaccard(nameWords(a.name), nameWords(b.name)))
  const numbered = numberOf(a.name) !== undefined && numberOf(a.name) === numberOf(b.name) ? 1 : 0
  return 0.6 * content + 0.15 * named + 0.25 * numbered
}

// A wrong pair never breaks the look (each width still gets its own classes); it only makes the
// code less compact. Missing a pair duplicates markup. So the bar is moderate.
const THRESHOLD = 0.3

export interface Entry {
  base?: IRNode
  alt?: IRNode
}

// Pairs two child lists in order (weighted LCS); unpaired layers exist in one design only.
export function align(base: IRNode[], alt: IRNode[], assets: Record<string, string>): Entry[] {
  const n = base.length
  const m = alt.length
  const sim = base.map((b) => alt.map((a) => similarity(b, a, assets)))
  const dp = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const s = sim[i][j]
      dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1], s >= THRESHOLD ? dp[i + 1][j + 1] + s : -1)
    }
  }
  const out: Entry[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    const s = sim[i][j]
    if (s >= THRESHOLD && dp[i][j] === dp[i + 1][j + 1] + s) out.push({ base: base[i++], alt: alt[j++] })
    else if (dp[i][j] === dp[i + 1][j]) out.push({ base: base[i++] })
    else out.push({ alt: alt[j++] })
  }
  while (i < n) out.push({ base: base[i++] })
  while (j < m) out.push({ alt: alt[j++] })
  return out
}

const lastOf = (row: (IRNode | undefined)[]) => {
  for (let i = row.length - 1; i >= 0; i--) if (row[i]) return row[i]!
  throw new Error('empty row')
}

// The same layers across several designs (narrow to wide), one row per layer: row[i] is its
// version in design i, undefined where it isn't drawn (or the design itself is absent: no list).
// Each design is paired with the rows so far through their widest layer, the closest in width.
export function alignAll(lists: (IRNode[] | undefined)[], assets: Record<string, string>): (IRNode | undefined)[][] {
  let rows: (IRNode | undefined)[][] = []
  lists.forEach((list, i) => {
    if (!list) return
    const byRep = new Map(rows.map((row) => [lastOf(row), row]))
    rows = align([...byRep.keys()], list, assets).map((e) => {
      const row = e.base ? byRep.get(e.base)! : Array<IRNode | undefined>(lists.length).fill(undefined)
      if (e.alt) row[i] = e.alt
      return row
    })
  })
  return rows
}

// Can two paired layers be one element? Content, links and behavior must be the same;
// boxes always can (their children are aligned in turn).
export function mergeable(a: IRNode, b: IRNode, assets: Record<string, string>): boolean {
  if (a.kind !== b.kind || a.kind === 'switch') return false
  if (a.role || b.role) return false // notation (fields, scroll links): each design keeps its own
  if (JSON.stringify(a.link ?? null) !== JSON.stringify(b.link ?? null)) return false
  // A hover look can't be scoped to some widths (hover:, group): a layer that has one stays apart
  // from one that hasn't (a button in one design, the form around it in another).
  if (a.kind === 'box' && b.kind === 'box' && (!a.hover !== !(b as IRBox).hover || !a.press !== !(b as IRBox).press)) return false
  if (a.kind === 'text') return textOf(a) === textOf(b)
  if (a.kind === 'image' || a.kind === 'svg') {
    const url = assets[a.asset]
    return !!url && url === assets[(b as typeof a).asset]
  }
  return true
}

// ---------- classes ----------

// Utilities grouped by the CSS they set, with the value that undoes them. A base class with no
// counterpart in the wide design is undone there ("flex-col" -> "lg:flex-row").
const EXACT: Record<string, [string, string?]> = {
  absolute: ['position', 'static'],
  relative: ['position', 'static'],
  fixed: ['position', 'static'],
  sticky: ['position', 'static'],
  flex: ['display', 'block'],
  block: ['display'],
  grid: ['display', 'block'],
  'flex-col': ['direction', 'flex-row'],
  'flex-row': ['direction'],
  'flex-wrap': ['wrap', 'flex-nowrap'],
  'flex-1': ['flex', 'flex-initial'],
  'shrink-0': ['shrink', 'shrink'],
  'self-stretch': ['self', 'self-auto'],
  'text-left': ['align'],
  'text-center': ['align', 'text-left'],
  'text-right': ['align', 'text-left'],
  'text-justify': ['align', 'text-left'],
  italic: ['italic', 'not-italic'],
  uppercase: ['case', 'normal-case'],
  lowercase: ['case', 'normal-case'],
  capitalize: ['case', 'normal-case'],
  underline: ['decoration', 'no-underline'],
  'line-through': ['decoration', 'no-underline'],
  'whitespace-nowrap': ['whitespace', 'whitespace-normal'],
  'whitespace-pre-line': ['whitespace', 'whitespace-normal'],
  'whitespace-pre': ['whitespace', 'whitespace-normal'],
  'overflow-hidden': ['overflow', 'overflow-visible'],
  'overflow-clip': ['overflow', 'overflow-visible'],
  'overflow-y-auto': ['overflow', 'overflow-visible'],
  'object-cover': ['object'],
  'object-contain': ['object'],
  'border-dashed': ['border-style', 'border-solid'],
  'outline-dashed': ['outline-style'],
  'bg-cover': ['bg-size', 'bg-auto'],
  'bg-contain': ['bg-size', 'bg-auto'],
  'bg-center': ['bg-position'],
  'bg-no-repeat': ['bg-repeat', 'bg-repeat'],
  'rounded-full': ['rounded', 'rounded-none'],
  'cursor-pointer': ['cursor'],
}

const WEIGHTS = new Set(['thin', 'extralight', 'light', 'normal', 'medium', 'semibold', 'bold', 'extrabold', 'black'])

const PREFIXES: [RegExp, string, string?][] = [
  [/^w-/, 'w', 'w-auto'],
  [/^h-/, 'h', 'h-auto'],
  [/^size-/, 'size'],
  [/^min-w-/, 'min-w', 'min-w-auto'],
  [/^max-w-/, 'max-w', 'max-w-none'],
  [/^min-h-/, 'min-h', 'min-h-0'],
  [/^max-h-/, 'max-h', 'max-h-none'],
  [/^left-/, 'left', 'left-auto'],
  [/^right-/, 'right', 'right-auto'],
  [/^top-/, 'top', 'top-auto'],
  [/^bottom-/, 'bottom', 'bottom-auto'],
  [/^translate-x-/, 'translate-x', 'translate-x-0'],
  [/^translate-y-/, 'translate-y', 'translate-y-0'],
  [/^items-/, 'items', 'items-stretch'],
  [/^justify-/, 'justify', 'justify-start'],
  [/^self-/, 'self', 'self-auto'],
  [/^line-clamp-/, 'line-clamp', 'line-clamp-none'],
  [/^aspect-/, 'aspect', 'aspect-auto'],
  [/^rounded/, 'rounded', 'rounded-none'],
  [/^shadow-/, 'shadow', 'shadow-none'],
  [/^blur-/, 'blur', 'blur-none'],
  [/^backdrop-blur-/, 'backdrop-blur', 'backdrop-blur-none'],
  [/^opacity-/, 'opacity', 'opacity-100'],
  [/^leading-/, 'leading', 'leading-normal'],
  [/^tracking-/, 'tracking', 'tracking-normal'],
  [/^text-\[#/, 'text-color'],
  // Named colors from tokens (text-primary, bg-primary, border-primary): sizes are always [..].
  [/^text-(?!\[)/, 'text-color'],
  [/^text-/, 'font-size'],
  [/^bg-size-/, 'bg-size', 'bg-auto'],
  [/^bg-position-/, 'bg-position'],
  [/^bg-\[#/, 'bg-color', 'bg-transparent'],
  [/^bg-\[/, 'bg-image', 'bg-none'],
  [/^bg-(?!none$|auto$)/, 'bg-color', 'bg-transparent'],
  [/^border-\[#/, 'border-color'],
  [/^border-(?!\[|[trblxy](-|$)|solid$)/, 'border-color'],
  [/^border/, 'border-width', 'border-0'],
  [/^outline-\[#/, 'outline-color'],
  [/^outline-(?!\[|none$|offset-)/, 'outline-color'],
  [/^outline/, 'outline-width', 'outline-0'],
]

function classify(cls: string): { group: string; reset?: string } {
  if (/^[^[]*:/.test(cls)) return { group: cls } // already has a variant (hover:, placeholder:…)
  const bare = cls.replace(/^-/, '')
  const exact = EXACT[bare]
  if (exact) return { group: exact[0], reset: exact[1] }
  if (bare.startsWith('font-')) {
    const v = bare.slice(5)
    return WEIGHTS.has(v) || /^\[\d+\]$/.test(v) ? { group: 'weight', reset: 'font-normal' } : { group: 'family' }
  }
  for (const [re, group, reset] of PREFIXES) if (re.test(bare)) return { group, reset }
  return { group: cls }
}

// Padding and gap set several sides at once ("px-4" = left + right), so they are compared side by side.
const SPACING: [RegExp, string[]][] = [
  [/^p-(.+)$/, ['pt', 'pr', 'pb', 'pl']],
  [/^px-(.+)$/, ['pl', 'pr']],
  [/^py-(.+)$/, ['pt', 'pb']],
  [/^(pt|pr|pb|pl)-(.+)$/, []],
  [/^gap-(?!x-|y-)(.+)$/, ['gap-x', 'gap-y']],
  [/^(gap-x|gap-y)-(.+)$/, []],
]

function spacing(classes: string[]): { sides: Map<string, string>; rest: string[] } {
  const sides = new Map<string, string>()
  const rest: string[] = []
  for (const cls of classes) {
    let used = false
    for (const [re, targets] of SPACING) {
      const m = re.exec(cls)
      if (!m) continue
      if (targets.length) targets.forEach((t) => sides.set(t, m[1]))
      else sides.set(m[1], m[2])
      used = true
      break
    }
    if (!used) rest.push(cls)
  }
  return { sides, rest }
}

// Changed sides back to the shortest classes: pl-20 + pr-20 -> px-20, gap-x-8 + gap-y-8 -> gap-8.
function compactSides(sides: Map<string, string>): string[] {
  const out: string[] = []
  const take = (keys: string[], prefix: string) => {
    const v = sides.get(keys[0])
    if (v === undefined || !keys.every((k) => sides.get(k) === v)) return
    keys.forEach((k) => sides.delete(k))
    out.push(`${prefix}-${v}`)
  }
  take(['pt', 'pr', 'pb', 'pl'], 'p')
  take(['pl', 'pr'], 'px')
  take(['pt', 'pb'], 'py')
  take(['gap-x', 'gap-y'], 'gap')
  for (const [k, v] of sides) out.push(`${k}-${v}`)
  return out
}

// Base classes + what the wide design changes, behind the breakpoint prefix.
export function mergeClasses(base: string[], alt: string[], bp: string): string[] {
  const b = spacing(base)
  const a = spacing(alt)
  const out = [...base]
  const changed = new Map<string, string>()
  for (const side of new Set([...b.sides.keys(), ...a.sides.keys()])) {
    const value = a.sides.get(side) ?? '0'
    if (b.sides.get(side) !== value && !(value === '0' && !b.sides.has(side))) changed.set(side, value)
  }
  out.push(...compactSides(changed).map((c) => `${bp}:${c}`))
  for (const cls of a.rest) if (!b.rest.includes(cls)) out.push(`${bp}:${cls}`)
  const altGroups = new Set(a.rest.map((c) => classify(c).group))
  const undone = new Set<string>()
  for (const cls of b.rest) {
    if (a.rest.includes(cls)) continue
    const { group, reset } = classify(cls)
    if (reset && !altGroups.has(group) && !undone.has(group)) {
      undone.add(group)
      out.push(`${bp}:${reset}`)
    }
  }
  return out
}

// Classes of one element drawn in several designs: the first design's, then what each wider
// design changes compared with the previous one, behind its own prefix.
export function mergeChain(designs: { cls: string[]; bp: string }[]): string[] {
  const out = [...designs[0].cls]
  for (let k = 1; k < designs.length; k++) {
    const prev = designs[k - 1].cls
    out.push(...mergeClasses(prev, designs[k].cls, designs[k].bp).slice(prev.length))
  }
  return out
}
