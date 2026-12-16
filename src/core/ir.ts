// Intermediate representation (IR): a plain-JSON description of the design.
// extract.ts builds it from Figma; the generator turns it into code.
// Nothing here depends on the Figma API.

export type Breakpoint = 'mobile' | 'tablet' | 'desktop'

export interface IRDocument {
  pages: IRPage[]
  overlays?: IROverlay[] // frames opened by "Open overlay"; not pages
  warnings: IRWarning[]
  tokens?: Record<string, string> // color variable/style reference ("var:<id>", "style:<id>") -> its Figma name
  // Color variables with Light and Dark modes: their value in each ("var:<id>" -> colors).
  schemes?: Record<string, { light: string; dark: string }>
}

export type OverlayPosition =
  | 'center'
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'manual'

export interface IROverlay {
  id: string
  name: string // PascalCase component name, e.g. "MenuOpen"
  position: OverlayPosition
  // "Manual" position: where it was placed over the frame of the button opening it; full: as wide as that frame.
  offset?: { x: number; y: number; full: boolean }
  // How it appears (the prototype's transition); none: instantly. Closing plays it backwards.
  animation?: IRAnimation
  backdrop?: string // color behind the overlay
  closeOnOutside: boolean
  root: IRBox
}

// What a warning is about; the plugin panel groups and ranks them by it.
export type WarningCategory = 'notation' | 'prototype' | 'pages' | 'unsupported'

export interface IRWarning {
  nodeId: string
  nodeName: string
  message: string
  category?: WarningCategory // default: unsupported
}

// A prototype transition: fade (Dissolve, Smart animate) or move in from a side; duration in ms.
export interface IRAnimation {
  kind: 'fade' | 'move'
  from?: 'left' | 'right' | 'top' | 'bottom'
  duration: number
  easing: string
}

export interface IRPage {
  id: string
  name: string // full frame name, e.g. "Shop / Desktop / Product — Blue shirt"
  title: string // last name segment, e.g. "Product — Blue shirt"
  route: string // "/" or "/product-blue-shirt"
  breakpoint: Breakpoint
  root: IRBox
  transition?: IRAnimation // how the prototype brings this page in (the first link to it with one)
}

export type IRNode = IRBox | IRText | IRImage | IRSvg | IRSwitch

// Direct children of any node (box children, switch states).
export function childNodes(n: IRNode): IRNode[] {
  return n.kind === 'box' ? n.children : n.kind === 'switch' ? n.states : []
}

export type Sizing = 'fixed' | 'hug' | 'fill'

// How an absolute node follows its parent's resize (Figma constraints).
// min = left/top, max = right/bottom, stretch = both edges, scale = percentages.
export type Constraint = 'min' | 'max' | 'center' | 'stretch' | 'scale'

export interface IRBase {
  id: string
  name: string
  x: number // relative to the parent box
  y: number
  width: number
  height: number
  sizing: { h: Sizing; v: Sizing }
  minWidth?: number
  maxWidth?: number
  minHeight?: number
  maxHeight?: number
  absolute: boolean // out of flow: parent has no auto layout, or "ignore auto layout" is on
  constraints?: { h: Constraint; v: Constraint } // only for absolute nodes
  opacity?: number
  rotation?: number // degrees, clockwise as in CSS; x, y, width, height are the unrotated box
  style: IRStyle
  link?: IRLink // from the prototype: what a click does
  timer?: { after: number; link: IRLink } // "After delay" (ms): what happens once the frame or variant is shown that long
  role?: IRRole // from the layer-name notation (docs/notation.md)
  fixed?: boolean // "Fix position when scrolling": stays in place while the page scrolls
  ratio?: [number, number] // "Lock aspect ratio" (width, height): a fluid width keeps these proportions
  cell?: IRCell // the place in a Grid auto layout parent
}

// Where a child of a Grid auto layout sits: anchor cell (from 0), spans, and its alignment in the cell.
export interface IRCell {
  row: number
  col: number
  rowSpan: number
  colSpan: number
  justify: 'start' | 'center' | 'end' | 'auto'
  align: 'start' | 'center' | 'end' | 'auto'
}

// A row or column of a Grid auto layout: a share of the free space (fr), pixels, or its content's size.
export interface IRTrack {
  type: 'flex' | 'fixed' | 'hug'
  value: number
}

// Input types a text field can take (input:email…): they change the keyboard and what the browser shows.
export type InputType = 'email' | 'tel' | 'url' | 'password' | 'number' | 'date'

// The layer-name notation (docs/notation.md): only what Figma itself can't express.
export type IRRole =
  | { type: 'field'; control: 'input' | 'textarea'; name: string; inputType?: InputType } // a box you can type into
  | { type: 'scroll'; target: string } // scroll:<layer name>: scrolls to that layer of a page (from anywhere, overlays too)

export type IRLink =
  | { type: 'page'; route: string } // navigate to another exported frame
  | { type: 'back' }
  | { type: 'url'; url: string; newTab: boolean }
  | { type: 'overlay'; overlay: string } // open (or swap to) an overlay by name
  | { type: 'close' } // close the current overlay
  | { type: 'scroll'; target: string } // node id on the same page
  | { type: 'state'; key: string; value: number } // show state `value` of switch `key`
  // "Set variable mode" to a light or dark mode: the site's colors switch; `also`: the click's other action
  | { type: 'scheme'; scheme: 'light' | 'dark'; also?: IRLink }

export interface IRStyle {
  fills?: IRPaint[] // bottom to top, as in Figma
  border?: IRBorder
  radius?: number | [number, number, number, number] | 'ellipse' // [tl, tr, br, bl]
  shadows?: IRShadow[]
  blur?: number
  backdropBlur?: number
  clip?: boolean
  scroll?: 'x' | 'y' | 'both' // the prototype's overflow scrolling: the content scrolls (or is swiped) inside
}

export type IRPaint =
  // token: the Figma color variable or style it comes from ("var:<id>" / "style:<id>", named in
  // IRDocument.tokens); name: the CSS color name the generator gives it (bg-primary).
  | { type: 'solid'; color: string; token?: string; name?: string }
  | { type: 'linear-gradient'; angle: number; stops: { color: string; position: number }[] }
  // center and radius: fractions of the layer's width and height.
  | { type: 'radial-gradient'; center: [number, number]; radius: [number, number]; stops: { color: string; position: number }[] }
  // Figma's angular gradient: from angle (CSS degrees) around center (fractions of width and height).
  | { type: 'conic-gradient'; center: [number, number]; angle: number; stops: { color: string; position: number }[] }
  // crop: the part of the image the layer shows (Figma "Crop"), as fractions of the image.
  | { type: 'image'; asset: string; fit: 'cover' | 'contain'; crop?: { x: number; y: number; w: number; h: number }; video?: string }

export interface IRBorder {
  color: string
  token?: string // as on IRPaint
  name?: string
  width: number | [number, number, number, number] // [t, r, b, l]
  align: 'inside' | 'center' | 'outside'
  dashed: boolean
}

export interface IRShadow {
  inset: boolean
  x: number
  y: number
  blur: number
  spread: number
  color: string
}

export interface IRLayout {
  direction: 'row' | 'col'
  gap: number
  crossGap?: number // between wrapped lines
  wrap: boolean
  padding: [number, number, number, number] // [t, r, b, l]
  justify: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'
  align: 'start' | 'center' | 'end' | 'baseline'
  // Grid auto layout: children in cells (IRBase.cell); gap is between columns, crossGap between rows.
  grid?: { cols: IRTrack[]; rows: IRTrack[] }
}

export interface IRBox extends IRBase {
  kind: 'box'
  component?: string // Figma component (or component set) name, for instances
  layout?: IRLayout // undefined: children are positioned absolutely
  children: IRNode[]
  // Interactive component variants shown "While hovering" / "While pressing" (Change to), placed
  // like this box; the generator turns their differences into hover:/active: classes.
  hover?: IRState
  press?: IRState
}

export interface IRState {
  node: IRNode
  duration?: number // ms of the prototype's transition; none: instant
  easing?: string // its curve, CSS: ease-out, cubic-bezier(…)
  delay?: number // ms before the look changes ("Mouse enter" with a delay)
  leaveDelay?: number // ms before it changes back ("Mouse leave" with a delay)
}

export interface IRText extends IRBase {
  kind: 'text'
  align: 'left' | 'center' | 'right' | 'justify'
  maxLines?: number
  spans: IRTextSpan[]
}

export interface IRTextSpan {
  text: string
  style: IRTextStyle
}

export interface IRTextStyle {
  family: string
  weight: number
  italic: boolean
  size: number
  lineHeight: 'auto' | { unit: 'px' | '%'; value: number }
  letterSpacing: { unit: 'px' | '%'; value: number }
  color?: string
  gradient?: IRPaint // a gradient text fill (on top of any color)
  colorToken?: string // as IRPaint.token / name
  colorName?: string
  textToken?: string // the Figma text style ("style:<id>"); textName: its CSS name (text-heading-h2)
  textName?: string
  textWeight?: boolean // textName is a step of a type scale: the weight is a class of its own
  decoration?: 'underline' | 'line-through'
  case?: 'upper' | 'lower' | 'title'
  link?: IRLink // text hyperlink
}

// Asset keys: "image:<hash>" (original image), "node:<id>" (render the node to PNG),
// "svg:<id>" (export the node as SVG). Bytes are fetched separately.
export interface IRImage extends IRBase {
  kind: 'image'
  asset: string
  fit: 'cover' | 'contain'
  // A video fill: its file in public/ ("/videos/hero.mp4"), which the user adds (plugins can't read
  // videos); the asset is its first frame as the poster.
  video?: string
}

export interface IRSvg extends IRBase {
  kind: 'svg'
  asset: string
  // Drawn in one color from a color variable: CSS can paint it, so it follows the variable's modes.
  color?: { color: string; token?: string; name?: string }
}

// A component instance whose variants change on click ("Change to"): one state per variant,
// states[0] is what the design shows initially. Rendered as v-if branches over `key`.
export interface IRSwitch extends IRBase {
  kind: 'switch'
  key: string
  states: IRNode[]
}
