// Intermediate representation (IR): a plain-JSON description of the design.
// extract.ts builds it from Figma; the generator turns it into code.
// Nothing here depends on the Figma API.

export type Breakpoint = 'mobile' | 'tablet' | 'desktop'

export interface IRDocument {
  pages: IRPage[]
  warnings: IRWarning[]
}

export interface IRWarning {
  nodeId: string
  nodeName: string
  message: string
}

export interface IRPage {
  id: string
  name: string // full frame name, e.g. "Shop / Desktop / Product — Blue shirt"
  title: string // last name segment, e.g. "Product — Blue shirt"
  route: string // "/" or "/product-blue-shirt"
  breakpoint: Breakpoint
  root: IRBox
}

export type IRNode = IRBox | IRText | IRImage | IRSvg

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
  style: IRStyle
  link?: IRLink // from the prototype: what a click does
}

export type IRLink =
  | { type: 'page'; route: string } // navigate to another exported frame
  | { type: 'back' }
  | { type: 'url'; url: string; newTab: boolean }

export interface IRStyle {
  fills?: IRPaint[] // bottom to top, as in Figma
  border?: IRBorder
  radius?: number | [number, number, number, number] | 'ellipse' // [tl, tr, br, bl]
  shadows?: IRShadow[]
  blur?: number
  backdropBlur?: number
  clip?: boolean
}

export type IRPaint =
  | { type: 'solid'; color: string }
  | { type: 'linear-gradient'; angle: number; stops: { color: string; position: number }[] }
  | { type: 'image'; asset: string; fit: 'cover' | 'contain' }

export interface IRBorder {
  color: string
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
}

export interface IRBox extends IRBase {
  kind: 'box'
  layout?: IRLayout // undefined: children are positioned absolutely
  children: IRNode[]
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
}

export interface IRSvg extends IRBase {
  kind: 'svg'
  asset: string
}
