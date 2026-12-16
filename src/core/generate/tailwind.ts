// IR node -> Tailwind v4 classes. Pure: no Figma, no DOM.
//
// Sizing strategy ("fluid fixed"): designers mostly use fixed sizes, so a literal copy
// breaks on any other screen width. Fixed widths become fluid where it's safe:
//  - in a column: max-w-[W], stretched by the column (w-full where it doesn't stretch)
//  - in a row:    w-[W] + min-w-0     (siblings shrink proportionally to their widths)
//  - images keep their aspect ratio when their width is fluid.
// Exact at the design width; graceful (not perfect) below it.
//
// Full-bleed ("bleed") boxes: the page root and every box as wide as a bleed parent.
// On screens wider than the design they stretch to the viewport (backgrounds go edge
// to edge) while their content stays centered at the design width:
//  - auto layout: horizontal padding grows to max(pad, (100% - W)/2 + pad)
//  - absolute children: positioned from the center; full-width layers stretch.

import {
  childNodes,
  type IRBorder,
  type IRBox,
  type IRCell,
  type IRNode,
  type IRPaint,
  type IRStyle,
  type IRText,
  type IRTextStyle,
  type IRTrack,
} from '../ir.ts'
import { springName } from './spring.ts'

// ponytail: a variant switch is rendered as its states (see vue.ts), never as an element itself.

export interface ClassContext {
  assets: Record<string, string> // asset key -> public URL
  root?: 'page' | 'overlay' | 'content' // what the root node is; default page
  overlayFull?: boolean // an overlay as wide as the screen it opens over (a dropdown menu)
  overlayScreen?: boolean // an overlay as tall as the screen it opens over (a side drawer)
  bodyFont?: string // font token set on the page (--font-sans): texts in it need no font-* class
}

// A text's classes without the page's own font (inherited). Only the base one: a font-* behind a
// breakpoint still switches back to it.
export const withoutBodyFont = (cls: string[], ctx: ClassContext) => cls.filter((c) => c !== `font-${ctx.bodyFont}`)

export interface Classes {
  cls: string[]
}

export const num = (v: number) => String(Math.round(v * 100) / 100)

// Spacing scale (Tailwind's 4px steps, halves included) when exact, else an arbitrary px value:
// sp('w', 32) -> "w-8", sp('gap', 10) -> "gap-2.5", sp('px', 23) -> "px-[23px]".
export function sp(prefix: string, v: number): string {
  if (v === 0) return `${prefix}-0`
  if (v > 0 && v % 2 === 0) return `${prefix}-${v / 4}`
  return `${prefix}-[${num(v)}px]`
}

// Tailwind's radius scale when exact, else an arbitrary px value: 8 -> "rounded-lg", 10 -> "rounded-[10px]".
const RADIUS: Record<number, string> = { 2: 'xs', 4: 'sm', 6: 'md', 8: 'lg', 12: 'xl', 16: '2xl', 24: '3xl', 32: '4xl' }
const rounded = (corner: string, v: number) => (RADIUS[v] ? `rounded${corner}-${RADIUS[v]}` : `rounded${corner}-[${num(v)}px]`)

// Arbitrary value; spaces become underscores as Tailwind requires.
const arb = (prefix: string, value: string) => `${prefix}-[${value.replace(/ /g, '_')}]`
const pct = (v: number) => `${num(v * 100)}%`

// An aspect ratio as a class, as a small fraction when there is one: 300×375 -> "aspect-4/5".
export function aspect(w: number, h: number): string {
  if (Math.abs(w - h) < 0.5) return 'aspect-square'
  for (let d = 1; d <= 20; d++) {
    const n = Math.round((w / h) * d)
    if (n && Math.abs(n / d - w / h) < 0.002) return n === 16 && d === 9 ? 'aspect-video' : `aspect-${n}/${d}`
  }
  return `aspect-[${num(w)}/${num(h)}]`
}
// A color as a utility value: its token name ("primary" -> bg-primary) or the value itself (bg-[#7d5ba6]).
export const colorValue = (hex: string, name?: string) => name ?? `[${hex}]`

const EASE: Record<string, string> = { 'ease-in': 'ease-in', 'ease-out': 'ease-out', 'ease-in-out': 'ease-in-out', linear: 'ease-linear' }
// A prototype transition curve (CSS) as a class: ease-out, ease-[cubic-bezier(…)].
// A spring is a named curve in @theme (generate/spring.ts).
export const easeClass = (easing: string) => {
  const spring = springName(easing)
  return spring ? `ease-${spring}` : (EASE[easing] ?? `ease-[${easing}]`)
}

export function fontToken(family: string): string {
  return (
    family
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'default'
  )
}

// ---------- node ----------

// A line drawn as a thin filled box (1-2px high, much wider than high).
export function isRule(n: IRNode): n is IRBox {
  if (n.kind !== 'box' || n.children.length || n.link || n.hover || n.press || n.sizing.v === 'fill') return false
  const { fills = [], border, radius, shadows } = n.style
  return (
    fills.length === 1 &&
    fills[0].type === 'solid' &&
    !border &&
    !radius &&
    !shadows &&
    n.height <= 2 &&
    n.width >= Math.max(16, 8 * n.height)
  )
}

const same = (a: number, b: number) => Math.abs(a - b) < 0.5
// Edges: designs often sit half a pixel off (x = 0.5 in a 375 frame); that is still the edge.
const near = (a: number, b: number) => Math.abs(a - b) <= 1

// Figma ticks "Clip content" on new frames, so it's only real when it cuts something: a layer
// reaching outside the frame, a shadow or blur, rounded corners, or a border (in CSS it takes room
// from the content; Figma draws it over the content).
export function clips(box: IRNode): boolean {
  const s = box.style
  if (!s.clip) return false
  if (s.radius || (s.border && s.border.align !== 'outside')) return true
  const inside = (n: IRNode, x: number, y: number): boolean =>
    childNodes(n).every((c) => {
      const cx = x + c.x
      const cy = y + c.y
      const within = cx >= -0.5 && cy >= -0.5 && cx + c.width <= box.width + 0.5 && cy + c.height <= box.height + 0.5
      return within && !c.style.shadows && !c.style.blur && (c.style.clip || inside(c, cx, cy))
    })
  return !inside(box, 0, 0)
}

// Equal fixed-width boxes that fill a row (cards, a gallery, two form fields): a grid of that many
// columns. 0: not a grid.
export function gridColumns(box: IRNode): number {
  const l = box.kind === 'box' ? box.layout : undefined
  if (box.kind !== 'box' || !l || l.grid || l.direction !== 'row' || l.justify !== 'start' || l.gap < 0) return 0
  const kids = box.children.filter((c) => !c.absolute)
  const w = kids[0]?.width
  if (kids.length < 2 || !kids.every((c) => c.kind === 'box' && c.sizing.h === 'fixed' && same(c.width, w))) return 0
  const inner = box.width - l.padding[1] - l.padding[3]
  const n = Math.round((inner + l.gap) / (w + l.gap))
  if (n < 2 || Math.abs(n * w + (n - 1) * l.gap - inner) > 1 || (!l.wrap && kids.length !== n)) return 0
  return n
}

// A grid hugging its cards has the cards' width; without them sizing it, it keeps that width itself.
const widthSizing = (n: IRNode) => (n.sizing.h === 'hug' && gridColumns(n) ? 'fixed' : n.sizing.h)

// Auto layout aligned to the start whose children all have their own size across it: CSS's default
// (stretch) gives the same result, so the box needs no items-* and its children no w-full
// (media keep theirs: the height of a stretched <img> doesn't follow its width).
export function stretches(box: IRBox): boolean {
  const l = box.layout
  if (l?.align !== 'start') return false
  const kids = box.children.filter((c) => !c.absolute)
  if (l.direction === 'col') return kids.every((c) => widthSizing(c) !== 'hug')
  return kids.every(
    (c) =>
      (c.kind === 'text' && !c.style.fills?.length && !c.style.border) ||
      c.sizing.v === 'fill' ||
      (c.sizing.v === 'fixed' && !(c.kind === 'box' && c.layout)),
  )
}

// An overlay root keeps its designed size, so it (and its subtree) is never full-bleed.
export function isBleed(node: IRNode, parent: IRBox | null, parentBleed: boolean, pageRoot = true): boolean {
  if (!parent) return pageRoot
  return parentBleed && near(node.width, parent.width) && (!node.absolute || near(node.x, 0))
}

export function nodeClasses(node: IRNode, parent: IRBox | null, ctx: ClassContext, parentBleed = false): Classes {
  const own = ownClasses(node, parent, ctx, parentBleed)
  return { cls: [...new Set([...placementClasses(node, parent, ctx, parentBleed), ...own.cls])] }
}

// Where the node sits in its parent: position and size. A reusable component leaves
// these to the place it's used (they arrive through the `class` attribute).
export function placementClasses(node: IRNode, parent: IRBox | null, ctx: ClassContext, parentBleed = false): string[] {
  if (!parent) {
    if (ctx.root === 'overlay') {
      // A fixed height stays (a panel spreading its content top to bottom needs it); never past the screen.
      const h = ctx.overlayScreen ? ['h-screen'] : node.sizing.v === 'hug' ? [] : [sp('h', node.height)]
      return ['relative', ...(ctx.overlayFull ? ['w-full'] : [sp('w', node.width), 'max-w-full']), ...h, 'max-h-screen', 'overflow-y-auto']
    }
    // A screen narrower than the design squeezes some blocks past its edge; clip them rather than
    // let the whole page scroll sideways (clip, not hidden: sticky elements keep working).
    const clip = clips(node) ? [] : ['overflow-x-clip'] // a clipping frame is overflow-clip already
    if (ctx.root === 'content') return ['relative', 'w-full', 'grow', ...clip] // page content inside a layout's <main> (grow, not flex-1: a basis of 0 lets a clipped page of fixed height shrink)
    return ['relative', 'w-full', 'min-h-screen', ...clip]
  }
  if (node.absolute) {
    const placed = absolute(node, parent, parentBleed)
    // "Fix position when scrolling": pinned to the screen where it was drawn on it.
    return node.fixed ? [...placed.map((c) => (c === 'absolute' ? 'fixed' : c)), 'z-40'] : placed
  }
  // In-flow siblings of absolute nodes must be positioned too, or they'd paint underneath.
  const inFlow = [...(parent.children.some((c) => c.absolute) ? ['relative'] : []), ...flow(node, parent)]
  // A fixed block in the flow (a header) sticks to the top of the screen as the page scrolls.
  return node.fixed ? [...inFlow.filter((c) => c !== 'relative'), 'sticky', 'top-0', 'z-40'] : inFlow
}

// What the node looks like: layout, style, text.
export function ownClasses(node: IRNode, parent: IRBox | null, ctx: ClassContext, parentBleed = false): Classes {
  const cls: string[] = []
  const bleed = isBleed(node, parent, parentBleed, ctx.root !== 'overlay')

  if (node.kind === 'box') {
    // (Absolute and sticky/fixed boxes are positioned already.)
    if (node.children.some((c) => c.absolute) && !node.absolute && !node.fixed) cls.push('relative')
    if (!parent && !node.layout) cls.push(sp('h', node.height))
    if (node.layout) cls.push(...layout(node, bleed))
  }

  if (node.kind === 'text') cls.push(...textBlock(node))
  if (node.kind === 'image') cls.push(node.fit === 'contain' ? 'object-contain' : 'object-cover')
  // A picture drawn wider than its frame (cropped by it): Tailwind's base caps images at 100%.
  if ((node.kind === 'image' || node.kind === 'svg') && parent && node.width > parent.width + 0.5) cls.push('max-w-none')

  const s = style(node.style, node, ctx)
  // A page clips with overflow: clip, not hidden: a hidden one would hold its sticky header in place
  // and could be scrolled by anchor links.
  // A page scrolls as the browser window does: its own Overflow scrolling adds nothing.
  const scroll = /^overflow-[xy]?-?auto$|^\[scrollbar-width:none\]$/
  cls.push(
    ...(parent || ctx.root === 'overlay'
      ? s.cls
      : s.cls.filter((c) => !scroll.test(c)).map((c) => (c === 'overflow-hidden' ? 'overflow-clip' : c))),
  )
  if (node.opacity !== undefined)
    cls.push(Number.isInteger(node.opacity * 100) ? `opacity-${node.opacity * 100}` : `opacity-[${node.opacity}]`)
  const turn = node.rotation
  if (turn) cls.push(Number.isInteger(turn) ? `${turn < 0 ? '-' : ''}rotate-${Math.abs(turn)}` : `rotate-[${num(turn)}deg]`)
  if (node.minWidth !== undefined) cls.push(sp('min-w', node.minWidth))
  if (node.maxWidth !== undefined) cls.push(sp('max-w', node.maxWidth))
  if (node.minHeight !== undefined) cls.push(sp('min-h', node.minHeight))
  if (node.maxHeight !== undefined) cls.push(sp('max-h', node.maxHeight))

  return { cls }
}

// Which axes get an explicit size: text never gets a height, hug never gets a size.
function sized(node: IRNode) {
  return { w: node.sizing.h !== 'hug', h: node.kind !== 'text' && node.sizing.v !== 'hug' }
}

// ---------- absolute positioning (Figma constraints) ----------

function absolute(node: IRNode, parent: IRBox, parentBleed: boolean): string[] {
  const c = node.constraints ?? { h: 'min', v: 'min' }
  const s = sized(node)
  // <img> is a replaced element: left+right (or top+bottom) alone don't stretch it, it keeps
  // its intrinsic aspect ratio. Stretched images need an explicit size.
  const replaced = node.kind === 'image' || node.kind === 'svg'
  const horizontal =
    parentBleed && (c.h === 'min' || c.h === 'max' || c.h === 'center')
      ? bleedAxis(node, parent, c.h, s.w, replaced)
      : axis(c.h, node.x, node.width, parent.width, ['left', 'right', 'w', 'translate-x'], s.w, replaced)
  return ['absolute', ...horizontal, ...axis(c.v, node.y, node.height, parent.height, ['top', 'bottom', 'h', 'translate-y'], s.h, replaced)]
}

// Size of an element stretched between two insets (used for replaced elements).
const stretchSize = (dim: string, insets: number) => (same(insets, 0) ? `${dim}-full` : arb(dim, `calc(100% - ${num(insets)}px)`))

// Inside a full-bleed parent: full-width layers stretch; the rest keep their place relative to a
// design-width frame centered in the viewport, anchored on their nearer side, so on a screen
// narrower than the design they stay at least their designed distance from that edge.
function bleedAxis(node: IRNode, parent: IRBox, con: string, hasSize: boolean, replaced: boolean): string[] {
  const atLeft = near(node.x, 0)
  const atRight = near(node.x + node.width, parent.width)
  if (atLeft && atRight) return ['left-0', 'right-0', ...(replaced ? ['w-full'] : [])]
  // A box touching one design edge (an overlay, a color panel) extends to the viewport edge.
  // Images don't: growing them would shift or crop the picture.
  if (node.kind === 'box' && (atLeft || atRight) && hasSize) {
    const w = arb('w', `calc((100% - ${num(parent.width)}px) / 2 + ${num(node.width)}px)`)
    return [atLeft ? 'left-0' : 'right-0', w]
  }
  // Centered in the design (a logo between menu and cart, a heading): it stays centered on any
  // width. Text and boxes sit between equal insets, so on a narrow screen they get narrower and
  // keep their margins; images keep their size.
  const half = parent.width / 2
  // 1px slack: a 65px-wide text at x=687 in 1440 is centered by eye.
  const centered = Math.abs(node.x + node.width / 2 - half) <= 1
  if (centered && !replaced) {
    const inset = `max(${num(node.x)}px, calc(50% - ${num(half - node.x)}px))`
    return [arb('left', inset), arb('right', inset), ...(hasSize ? [] : ['mx-auto', 'w-fit'])]
  }
  if (con === 'center' || centered) {
    return axis('center', node.x, node.width, parent.width, ['left', 'right', 'w', 'translate-x'], hasSize)
  }
  const size = hasSize ? [sp('w', node.width)] : []
  if (node.x + node.width / 2 <= half) {
    return [arb('left', `max(${num(node.x)}px, calc(50% - ${num(half - node.x)}px))`), ...size]
  }
  const far = parent.width - node.x - node.width
  return [arb('right', `max(${num(far)}px, calc(50% - ${num(half - far)}px))`), ...size]
}

function axis(
  con: string,
  pos: number,
  size: number,
  parentSize: number,
  [start, end, dim, shift]: string[],
  hasSize: boolean,
  replaced = false,
): string[] {
  const far = parentSize - pos - size
  const dimension = hasSize ? [sp(dim, size)] : []
  switch (con) {
    case 'max':
      return [sp(end, far), ...dimension]
    case 'stretch':
      return [sp(start, pos), sp(end, far), ...(replaced ? [stretchSize(dim, pos + far)] : [])]
    case 'scale':
      return [`${start}-[${pct(pos / parentSize)}]`, ...(hasSize ? [`${dim}-[${pct(size / parentSize)}]`] : [])]
    case 'center': {
      const offset = pos + size / 2 - parentSize / 2
      const at = offset === 0 ? `${start}-1/2` : arb(start, `calc(50% ${offset < 0 ? '-' : '+'} ${num(Math.abs(offset))}px)`)
      return [at, `-${shift}-1/2`, ...dimension]
    }
    default:
      return [sp(start, pos), ...dimension]
  }
}

// ---------- in-flow sizing (parent has auto layout) ----------

function flow(node: IRNode, parent: IRBox): string[] {
  const layout = parent.layout!
  if (layout.grid) return cellClasses(node, parent)
  const row = layout.direction === 'row'
  const media = node.kind === 'image' || node.kind === 'svg'
  const stretched = stretches(parent) // the parent stretches this child across its axis
  const out: string[] = []
  let fluidWidth = false
  // (A picture has no content to hug: hugging, it keeps its drawn size.)
  const hug = (v: string) => (media && v === 'hug' ? 'fixed' : v)
  const w = gridColumns(parent) ? 'cell' : hug(widthSizing(node)) // a grid cell takes its column's width

  // width
  // A hugging box in a column takes its content's width, but never more than the column:
  // on a screen narrower than the design its fixed children shrink instead of overflowing.
  if (w === 'hug' && !row && node.kind === 'box') out.push('max-w-full')
  if (w === 'fill') out.push(...(row ? ['flex-1', 'min-w-0'] : stretched ? [] : ['self-stretch']))
  else if (w === 'fixed') {
    if (row) out.push(sp('w', node.width), media ? 'shrink-0' : 'min-w-0')
    // In a column that hugs its content, w-full would follow the content (often a short text):
    // a fixed child is what gives the column its width, so it stays fixed (but never overflows).
    else if (widthSizing(parent) === 'hug') out.push(sp('w', node.width), 'max-w-full')
    else {
      const inner = parent.width - layout.padding[1] - layout.padding[3]
      if (!stretched || media) out.push('w-full')
      if (node.width < inner - 0.5) out.push(sp('max-w', node.width))
      fluidWidth = true
    }
  }

  // height
  const v = hug(node.sizing.v)
  // A picture stretched both ways in a row: its drawn ratio sets the row's height, not the photo's own.
  if (v === 'fill' && row && media && w === 'fill') out.push(aspect(node.width, node.height))
  if (v === 'fill') out.push(...(!row ? ['flex-1', 'min-h-0'] : stretched ? [] : ['self-stretch']))
  else if (v === 'fixed' && node.kind !== 'text') {
    // (With "Lock aspect ratio" a picture that fills its parent's width keeps it too: one class for every copy.)
    const ratio = node.ratio ?? [node.width, node.height]
    if (media) out.push(fluidWidth || (node.ratio && w === 'fill') ? aspect(...ratio) : sp('h', node.height))
    // Content can grow when the width shrinks, so a laid-out box gets a minimum, not a cap. Unless the
    // design lets its content run past the frame already: what follows starts at the frame's edge.
    else if (node.kind === 'box' && node.layout && !node.children.some((c) => !c.absolute && c.y + c.height > node.height + 0.5))
      out.push(sp('min-h', node.height))
    else out.push(sp('h', node.height))
  }

  // A hugging box that clips would shrink past its content in a full parent (overflow drops the
  // browser's content minimum); in Figma it never does.
  if ((row ? w : v) === 'hug' && node.kind === 'box' && clips(node) && !parent.style.scroll) out.push('shrink-0')
  // Inside a scroller nothing is squeezed: what doesn't fit scrolls.
  if (parent.style.scroll) return [...out.filter((c) => c !== 'min-w-0' && c !== 'min-h-0'), 'shrink-0']
  return out
}

// ---------- grid auto layout ----------

// Tracks as Tailwind: grid-cols-3 for equal shares, else each track spelled out ([200px_minmax(0,1fr)]).
// ponytail: a hugging track becomes auto, close to Figma's fit-content.
function tracks(prefix: string, ts: IRTrack[]): string {
  if (ts.every((t) => t.type === 'flex' && t.value === 1)) return `${prefix}-${ts.length}`
  const size = (t: IRTrack) => (t.type === 'fixed' ? `${num(t.value)}px` : t.type === 'hug' ? 'auto' : `minmax(0,${num(t.value)}fr)`)
  return arb(prefix, ts.map(size).join(' '))
}

// Whether CSS places the children where Figma has them by itself: row by row, in child order,
// each at the first free cell its span fits (so no col-start/row-start is needed).
export function autoPlaced(box: IRBox): boolean {
  const cols = box.layout!.grid!.cols.length
  const taken = new Set<string>()
  const free = (r: number, c: number, rs: number, cs: number) => {
    for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) if (taken.has(`${r + i},${c + j}`)) return false
    return true
  }
  let r = 0
  let c = 0
  for (const { cell } of box.children) {
    if (!cell) continue
    if (cell.colSpan > cols) return false
    while (c + cell.colSpan > cols || !free(r, c, cell.rowSpan, cell.colSpan)) if (++c + cell.colSpan > cols) [r, c] = [r + 1, 0]
    if (r !== cell.row || c !== cell.col) return false
    for (let i = 0; i < cell.rowSpan; i++) for (let j = 0; j < cell.colSpan; j++) taken.add(`${r + i},${c + j}`)
    c += cell.colSpan
  }
  return true
}

// A child of a Grid auto layout: its cell, spans, and size and alignment inside the cell. Filling
// the cell is CSS's default (stretch); a picture is told so, as it would keep its own size.
function cellClasses(node: IRNode, parent: IRBox): string[] {
  const c = node.cell
  if (!c) return []
  const out = autoPlaced(parent) ? [] : [`col-start-${c.col + 1}`, `row-start-${c.row + 1}`]
  if (c.colSpan > 1) out.push(`col-span-${c.colSpan}`)
  if (c.rowSpan > 1) out.push(`row-span-${c.rowSpan}`)
  const media = node.kind === 'image' || node.kind === 'svg'
  const self = (a: IRCell['align']) => (a === 'auto' ? 'start' : a)
  const h = media && node.sizing.h === 'hug' ? 'fixed' : node.sizing.h
  const v = media && node.sizing.v === 'hug' ? 'fixed' : node.sizing.v
  if (h === 'fill') {
    if (media) out.push('w-full')
  } else {
    if (h === 'fixed') out.push(sp('w', node.width), 'max-w-full')
    if (h === 'hug' || self(c.justify) !== 'start') out.push(`justify-self-${self(c.justify)}`)
  }
  if (v === 'fill') {
    if (media) out.push('h-full')
  } else {
    if (v === 'fixed' && node.kind !== 'text') out.push(sp(node.kind === 'box' && node.layout ? 'min-h' : 'h', node.height))
    if (v === 'hug' || self(c.align) !== 'start') out.push(`self-${self(c.align)}`)
  }
  return out
}

// ---------- auto layout ----------

function layout(box: IRBox, bleed: boolean): string[] {
  const l = box.layout!
  if (l.grid) {
    const gaps = l.gap === l.crossGap ? [sp('gap', l.gap)] : [sp('gap-x', l.gap), sp('gap-y', l.crossGap ?? 0)]
    return [
      'grid',
      tracks('grid-cols', l.grid.cols),
      ...(l.grid.rows.some((t) => t.type === 'fixed') ? [tracks('grid-rows', l.grid.rows)] : []),
      ...gaps.filter((g) => !/-0$/.test(g)),
      ...padding(innerPadding(l.padding, box.style.border), bleed ? box.width : 0),
    ]
  }
  const row = l.direction === 'row'
  const cols = gridColumns(box)
  const out = cols ? ['grid', `grid-cols-${cols}`] : ['flex']
  if (!row) out.push('flex-col')
  if (l.wrap && !cols) out.push('flex-wrap')

  // ponytail: negative spacing (overlapping items) is dropped; needs negative margins.
  if (l.wrap) {
    if (l.gap > 0) out.push(sp(row ? 'gap-x' : 'gap-y', l.gap))
    if (l.crossGap) out.push(sp(row ? 'gap-y' : 'gap-x', l.crossGap))
  } else if (l.gap > 0) out.push(sp('gap', l.gap))

  out.push(...padding(innerPadding(l.padding, box.style.border), bleed ? box.width : 0))
  if (l.justify !== 'start') out.push(`justify-${l.justify}`)
  if (!stretches(box)) out.push(`items-${l.align}`) // CSS default is stretch, Figma's is start
  return out
}

// Figma draws an inside (or center) stroke over the padding; a CSS border takes room of its own.
// The padding gives the border's width back, so the box keeps its designed size.
// ponytail: a border wider than its padding still grows the box; absolute children in a
// bordered frame sit the border's width off (CSS measures from inside the border).
function innerPadding(pad: [number, number, number, number], b: IRBorder | undefined): [number, number, number, number] {
  if (!b || b.align === 'outside') return pad
  const w = typeof b.width === 'number' ? [b.width, b.width, b.width, b.width] : b.width
  return pad.map((p, i) => Math.max(0, p - w[i])) as [number, number, number, number]
}

// bleedWidth > 0: horizontal padding grows so the content box stays at the design width, centered.
// ("%" in padding is the parent's width, which equals the box's own width for bleed boxes.)
// px-page-24/1440: the page-* utilities in main.css (project.ts), for whole pixels.
function padding([t, r, b, l]: [number, number, number, number], bleedWidth = 0): string[] {
  const x = (prefix: string, v: number) =>
    !bleedWidth
      ? sp(prefix, v)
      : Number.isInteger(v) && Number.isInteger(bleedWidth)
        ? `${prefix}-page-${v}/${bleedWidth}`
        : arb(prefix, `max(${num(v)}px, calc((100% - ${num(bleedWidth)}px) / 2 + ${num(v)}px))`)
  if (!bleedWidth && t === r && r === b && b === l) return t ? [sp('p', t)] : []
  const out: string[] = []
  if (t === b) {
    if (t) out.push(sp('py', t))
  } else {
    if (t) out.push(sp('pt', t))
    if (b) out.push(sp('pb', b))
  }
  // No side padding: children are full-width themselves (and bleed further down), so leave it.
  if (l === r) {
    if (l) out.push(x('px', l))
  } else {
    out.push(x('pl', l), x('pr', r))
  }
  return out
}

// ---------- visual style ----------

function style(s: IRStyle, node: IRNode, ctx: ClassContext): Classes {
  // An SVG draws its own fills, strokes, corners, shadows and blur: as classes they'd be drawn
  // twice (an icon that is one filled vector became a filled square).
  if (node.kind === 'svg') return { cls: [] }
  const out: string[] = []
  const bg = background(s.fills ?? [], node, ctx)
  out.push(...bg.cls)

  const b = s.border
  if (b) {
    if (b.align === 'outside' && typeof b.width === 'number') {
      // An outline is drawn outside the box and doesn't change layout, like Figma's outside stroke.
      out.push(`outline-[${num(b.width)}px]`, `outline-${colorValue(b.color, b.name)}`)
      if (b.dashed) out.push('outline-dashed')
    } else {
      if (typeof b.width === 'number') out.push(b.width === 1 ? 'border' : `border-[${num(b.width)}px]`)
      else {
        const [t, r, bo, l] = b.width
        ;(
          [
            ['t', t],
            ['r', r],
            ['b', bo],
            ['l', l],
          ] as const
        ).forEach(([side, w]) => {
          if (w) out.push(w === 1 ? `border-${side}` : `border-${side}-[${num(w)}px]`)
        })
      }
      out.push(`border-${colorValue(b.color, b.name)}`)
      if (b.dashed) out.push('border-dashed')
    }
  }

  if (s.radius === 'ellipse')
    out.push(node.width === node.height ? 'rounded-full' : 'rounded-[50%]') // a circle, else an oval
  else if (typeof s.radius === 'number') {
    out.push(s.radius >= Math.min(node.width, node.height) / 2 ? 'rounded-full' : rounded('', s.radius))
  } else if (s.radius) {
    const [tl, tr, br, bl] = s.radius
    ;(
      [
        ['tl', tl],
        ['tr', tr],
        ['br', br],
        ['bl', bl],
      ] as const
    ).forEach(([corner, v]) => {
      if (v) out.push(rounded(`-${corner}`, v))
    })
  }

  if (s.shadows) {
    const list = s.shadows.map(
      (sh) => `${sh.inset ? 'inset ' : ''}${num(sh.x)}px ${num(sh.y)}px ${num(sh.blur)}px ${num(sh.spread)}px ${sh.color}`,
    )
    out.push(arb('shadow', list.join(',')))
  }
  // ponytail: Figma blur radius ~ 2x CSS blur(); halved as an approximation.
  if (s.blur) out.push(`blur-[${num(s.blur / 2)}px]`)
  if (s.backdropBlur) out.push(`backdrop-blur-[${num(s.backdropBlur / 2)}px]`)
  // Overflow scrolling: scrolls with the wheel, swipes on touch screens; no scrollbar, as in the prototype.
  if (s.scroll) out.push({ x: 'overflow-x-auto', y: 'overflow-y-auto', both: 'overflow-auto' }[s.scroll], '[scrollbar-width:none]')
  else if (clips(node)) out.push('overflow-hidden')

  return { cls: out }
}

// Figma lists paints bottom -> top; CSS lists background layers top -> bottom.
export const IMAGE_QUALITY = 85 // nuxt.config image.quality; bgPhoto spells the same URL out

// A photo background as @nuxt/image's own resized WebP (its URL for <NuxtImg>), at twice the size it
// is drawn at, for sharp screens; ipx never enlarges. These are prerendered by nuxt.config.
// ponytail: "cover" on a box much narrower than the photo draws it wider than this; image sizes in
// the IR would make it exact.
function bgPhoto(url: string, node: IRNode, crop?: { w: number; h: number }): string {
  if (/\.(svg|gif)$/.test(url)) return url
  const w = Math.round(2 * Math.max(node.width / (crop?.w ?? 1), node.height / (crop?.h ?? 1)))
  return `/_ipx/w_${w}&f_webp&q_${IMAGE_QUALITY}${url}`
}

// A gradient paint as a CSS image.
function gradientImage(p: IRPaint): string | undefined {
  if (!('stops' in p)) return undefined
  const stops = p.stops.map((s) => `${s.color} ${pct(s.position)}`).join(',')
  if (p.type === 'linear-gradient') return `linear-gradient(${p.angle}deg,${stops})`
  const [x, y] = p.center.map(pct)
  if (p.type === 'conic-gradient') return `conic-gradient(from ${p.angle}deg at ${x} ${y},${stops})`
  const [rx, ry] = p.radius.map(pct)
  return `radial-gradient(${rx} ${ry} at ${x} ${y},${stops})`
}

function background(fills: IRPaint[], node: IRNode, ctx: ClassContext): Classes {
  if (!fills.length) return { cls: [] }
  const cls: string[] = []
  const layers: { image: string; size: string; position: string }[] = []

  fills.forEach((p, i) => {
    if (p.type === 'solid' && i === 0) cls.push(`bg-${colorValue(p.color, p.name)}`)
    else if (p.type === 'solid') layers.unshift({ image: `linear-gradient(${p.color},${p.color})`, size: 'auto', position: 'center' })
    else if (p.type !== 'image') layers.unshift({ image: gradientImage(p)!, size: 'auto', position: 'center' })
    else {
      const url = ctx.assets[p.asset]
      if (url)
        layers.unshift({ image: `url(${bgPhoto(url, node, p.crop)})`, ...(p.crop ? cropped(p.crop) : { size: p.fit, position: 'center' }) })
    }
  })

  // Classes, not an inline style: another design's width can then override or drop the background
  // (lg:bg-none); a style attribute would apply at every width. Several layers: comma lists.
  if (!layers.length) return { cls }
  cls.push(arb('bg', layers.map((l) => l.image).join(',')))
  if (layers.length === 1 && layers[0].position === 'center') {
    if (layers[0].size !== 'auto') cls.push(`bg-${layers[0].size}`, 'bg-center', 'bg-no-repeat')
  } else {
    cls.push(
      arb('bg-size', layers.map((l) => l.size).join(',')),
      arb('bg-position', layers.map((l) => l.position).join(',')),
      'bg-no-repeat',
    )
  }
  return { cls }
}

// Figma "Crop": the layer shows the part (x, y, w, h) of the image, in fractions of it. In CSS the
// image is scaled so that part fills the box (1/w), then shifted onto it (a background-position
// percentage p puts the image's point p over the box's point p, hence x / (1 - w)).
function cropped(c: { x: number; y: number; w: number; h: number }): { size: string; position: string } {
  const at = (from: number, part: number) => (part >= 0.9999 ? '0%' : pct(from / (1 - part)))
  return { size: `${pct(1 / c.w)} ${pct(1 / c.h)}`, position: `${at(c.x, c.w)} ${at(c.y, c.h)}` }
}

// ---------- text ----------

function textBlock(node: IRText): string[] {
  const out: string[] = []
  if (node.align !== 'left') out.push(`text-${node.align}`)
  if (node.maxLines) out.push(`line-clamp-${node.maxLines}`)
  if (node.sizing.h === 'hug') out.push('whitespace-nowrap') // Figma "auto width" text never wraps
  return out
}

const WEIGHTS: Record<number, string> = {
  100: 'thin',
  200: 'extralight',
  300: 'light',
  400: 'normal',
  500: 'medium',
  600: 'semibold',
  700: 'bold',
  800: 'extrabold',
  900: 'black',
}

// named: a text style token stands for size, line height, tracking and weight (text-heading-h2);
// false gives the values themselves, for comparing or merging with a design that has no token.
export function textClasses(t: IRTextStyle, named = true): string[] {
  const out = [`font-${fontToken(t.family)}`]
  const weight = WEIGHTS[t.weight] ? `font-${WEIGHTS[t.weight]}` : `font-[${t.weight}]`
  if (named && t.textName) {
    if (t.textWeight) out.push(weight)
    if (t.italic) out.push('italic')
    out.push(`text-${t.textName}`)
  } else {
    out.push(weight)
    if (t.italic) out.push('italic')
    out.push(`text-[${num(t.size)}px]`)
    if (t.lineHeight === 'auto')
      out.push('leading-[normal]') // (Tailwind's leading-normal is 1.5, not the font's own)
    else out.push(t.lineHeight.unit === 'px' ? sp('leading', t.lineHeight.value) : `leading-[${num(t.lineHeight.value / 100)}]`)
    if (t.letterSpacing.value) {
      out.push(
        t.letterSpacing.unit === 'px' ? `tracking-[${num(t.letterSpacing.value)}px]` : `tracking-[${num(t.letterSpacing.value / 100)}em]`,
      )
    }
  }
  // A gradient fill: the background drawn through the letters.
  const g = t.gradient && gradientImage(t.gradient)
  if (g) out.push(arb('bg', g), 'bg-clip-text', 'text-transparent')
  else if (t.color) out.push(`text-${colorValue(t.color, t.colorName)}`)
  if (t.decoration) out.push(t.decoration === 'underline' ? 'underline' : 'line-through')
  if (t.case) out.push(t.case === 'upper' ? 'uppercase' : t.case === 'lower' ? 'lowercase' : 'capitalize')
  return out
}
