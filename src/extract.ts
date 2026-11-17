// Figma nodes -> IR. The only module (besides code.ts/dump.ts) that touches figma.*.

import type {
  IRBorder, IRBox, IRDocument, IRLayout, IRLink, IRNode, IRPage, IRPaint, IRShadow, IRStyle,
  IRText, IRTextStyle, IRWarning, Sizing,
} from './ir.ts'
import { planPages } from './pages.ts'
import { gradientAngle, toHex } from './paint.ts'

type Warn = (message: string) => void

const r = (n: number) => Math.round(n * 100) / 100

// Figma's sandbox may predate Array.prototype.at/findLast, so keep to older built-ins.
const lastSolid = (list: IRPaint[]) => list.filter((p) => p.type === 'solid').pop() as Extract<IRPaint, { type: 'solid' }> | undefined

const VECTOR_TYPES = new Set(['VECTOR', 'BOOLEAN_OPERATION', 'STAR', 'POLYGON'])
const BOX_TYPES = new Set(['FRAME', 'GROUP', 'COMPONENT', 'INSTANCE', 'RECTANGLE', 'ELLIPSE'])

// ---------- document ----------

// Frame id -> route of every exported frame; set per extractDocument() call.
// ponytail: module state instead of threading a context through every helper.
let routes = new Map<string, string>()

// Top-level frames of the page, looking inside sections. Names starting with "_" are skipped.
function collectFrames(parent: PageNode | SectionNode): FrameNode[] {
  return parent.children.flatMap((n) => {
    if (!n.visible || n.name.startsWith('_')) return []
    if (n.type === 'SECTION') return collectFrames(n)
    return n.type === 'FRAME' ? [n] : []
  })
}

// Selected top-level frames, or all of them when nothing is selected.
export function extractDocument(): IRDocument {
  const page = figma.currentPage
  let frames = collectFrames(page)
  if (page.selection.length) {
    const selected = new Set(page.selection.map((n) => n.id))
    frames = frames.filter((f) => selected.has(f.id))
    if (!frames.length) throw new Error('Select top-level frames to export, or clear the selection to export the whole page.')
  }
  if (!frames.length) throw new Error('No frames to export on this page.')

  const plan = planPages(
    frames.map((f) => ({ id: f.id, name: f.name, width: f.width })),
    page.flowStartingPoints.map((p) => p.nodeId),
  )
  const warnings: IRWarning[] = [...plan.warnings]
  routes = new Map(plan.pages.map((p) => [p.id, p.route]))
  const pages = frames.map((frame, i): IRPage => ({
    ...plan.pages[i],
    root: extractNode(frame, null, warnings) as IRBox,
  }))
  return { pages, warnings }
}

// ---------- nodes ----------

function extractNode(node: SceneNode, parent: SceneNode | null, warnings: IRWarning[]): IRNode | null {
  if (!node.visible) return null
  const warn: Warn = (message) => warnings.push({ nodeId: node.id, nodeName: node.name, message })

  if ('isMask' in node && node.isMask) warn('Masks are not supported yet; the mask layer is rendered as a normal layer.')

  if (node.type === 'TEXT') return { kind: 'text', ...base(node, parent, warn), ...text(node, warn) }

  if (isSvg(node)) return { kind: 'svg', ...base(node, parent, warn, true), asset: `svg:${node.id}` }

  if (node.type === 'LINE') return line(node, parent, warn)

  if (!BOX_TYPES.has(node.type)) {
    warn(`${node.type} layers are not supported yet; skipped.`)
    return null
  }

  const b = base(node, parent, warn)
  const children = 'children' in node ? node.children.filter((c) => c.visible) : []
  const fills = b.style.fills ?? []
  const top = fills[fills.length - 1]

  // A leaf whose top fill is an image is an <img>, not a box with a background.
  if (!children.length && top?.type === 'image') {
    const rest = fills.slice(0, -1)
    return { kind: 'image', ...b, style: { ...b.style, fills: rest.length ? rest : undefined }, asset: top.asset, fit: top.fit }
  }

  return {
    kind: 'box',
    ...b,
    layout: layout(node, warn),
    children: children.map((c) => extractNode(c, node, warnings)).filter((n): n is IRNode => n !== null),
  }
}

// Geometry, sizing and style shared by every node kind.
function base(node: SceneNode, parent: SceneNode | null, warn: Warn, baked = false) {
  const box = node.absoluteBoundingBox ?? { x: 0, y: 0, width: node.width, height: node.height }
  const pbox = parent?.absoluteBoundingBox

  // SVG exports bake rotation in, so their size is the bounding box.
  if (!baked && 'rotation' in node && Math.abs(node.rotation) > 0.01) warn('Rotation is not supported yet; the layer is rendered unrotated.')

  const parentHasLayout = !!parent && 'layoutMode' in parent && (parent.layoutMode === 'HORIZONTAL' || parent.layoutMode === 'VERTICAL')
  const positioning = 'layoutPositioning' in node ? node.layoutPositioning : 'AUTO'
  const absolute = !!parent && (!parentHasLayout || positioning === 'ABSOLUTE')

  return {
    id: node.id,
    name: node.name,
    x: pbox ? r(box.x - pbox.x) : 0,
    y: pbox ? r(box.y - pbox.y) : 0,
    width: r(baked ? box.width : node.width),
    height: r(baked ? box.height : node.height),
    sizing: { h: sizing(node, 'layoutSizingHorizontal'), v: sizing(node, 'layoutSizingVertical') },
    ...limits(node),
    absolute,
    // Children of groups report constraints relative to the group's frame; good enough.
    ...(absolute && 'constraints' in node
      ? { constraints: { h: CONSTRAINT[node.constraints.horizontal], v: CONSTRAINT[node.constraints.vertical] } }
      : {}),
    ...('opacity' in node && node.opacity < 1 ? { opacity: r(node.opacity) } : {}),
    style: style(node, warn),
    link: link(node, warn),
  }
}

// ---------- prototype ----------

function pageLink(destinationId: string, warn: Warn): IRLink | undefined {
  const route = routes.get(destinationId)
  if (route) return { type: 'page', route }
  warn('Link target is not one of the exported frames; link skipped.')
  return undefined
}

// The first supported click action of the layer's prototype reactions.
function link(node: SceneNode, warn: Warn): IRLink | undefined {
  if (!('reactions' in node)) return undefined
  for (const reaction of node.reactions) {
    const trigger = reaction.trigger?.type
    if (trigger !== 'ON_CLICK' && trigger !== 'ON_PRESS') continue // hover, drag, timers: later
    const actions = reaction.actions ?? (reaction.action ? [reaction.action] : [])
    for (const a of actions) {
      if (a.type === 'BACK') return { type: 'back' }
      if (a.type === 'URL') return { type: 'url', url: a.url, newTab: a.openInNewTab ?? true }
      // Cast: Figma's global `Navigation` type clashes with the DOM lib's `Navigation` interface.
      const navigation = a.type === 'NODE' ? (a.navigation as unknown as string) : ''
      if (a.type !== 'NODE') {
        warn(`Prototype action "${a.type}" is not supported yet.`)
      } else if (navigation !== 'NAVIGATE') {
        warn(`Prototype action "${navigation}" is not supported yet.`)
      } else if (a.destinationId) {
        const l = pageLink(a.destinationId, warn)
        if (l) return l
      }
    }
  }
  return undefined
}

const CONSTRAINT = { MIN: 'min', MAX: 'max', CENTER: 'center', STRETCH: 'stretch', SCALE: 'scale' } as const

function sizing(node: SceneNode, key: 'layoutSizingHorizontal' | 'layoutSizingVertical'): Sizing {
  if (!(key in node)) return 'fixed'
  const v = (node as LayoutMixin)[key]
  return v === 'HUG' ? 'hug' : v === 'FILL' ? 'fill' : 'fixed'
}

function limits(node: SceneNode) {
  if (!('minWidth' in node)) return {}
  const out: { minWidth?: number; maxWidth?: number; minHeight?: number; maxHeight?: number } = {}
  if (node.minWidth != null) out.minWidth = node.minWidth
  if (node.maxWidth != null) out.maxWidth = node.maxWidth
  if (node.minHeight != null) out.minHeight = node.minHeight
  if (node.maxHeight != null) out.maxHeight = node.maxHeight
  return out
}

// A line is a thin box filled with the stroke color; a diagonal one becomes an SVG.
function line(node: LineNode, parent: SceneNode | null, warn: Warn): IRNode {
  const box = node.absoluteBoundingBox
  if (box && box.width > 0.01 && box.height > 0.01) return { kind: 'svg', ...base(node, parent, warn, true), asset: `svg:${node.id}` }

  const b = base(node, parent, () => {}) // rotation by 90deg is handled by using the bounding box
  const weight = typeof node.strokeWeight === 'number' ? node.strokeWeight : 1
  const color = lastSolid(paints(node.strokes, node, warn))
  return {
    kind: 'box',
    ...b,
    width: r(box?.width || weight),
    height: r(box?.height || weight),
    style: { ...b.style, border: undefined, fills: color ? [color] : undefined },
    children: [],
  }
}

// An icon: a vector, or a container holding only shapes (at least one real vector).
function isSvg(node: SceneNode): boolean {
  if (VECTOR_TYPES.has(node.type)) return true
  if (!['FRAME', 'GROUP', 'COMPONENT', 'INSTANCE'].includes(node.type) || hasImageFill(node)) return false

  let hasVector = false
  const onlyShapes = (n: SceneNode): boolean => {
    if (!n.visible) return true
    if (VECTOR_TYPES.has(n.type)) return (hasVector = true)
    if (n.type === 'ELLIPSE' || n.type === 'LINE') return true
    if (n.type === 'RECTANGLE') return !hasImageFill(n)
    if (n.type === 'FRAME' || n.type === 'GROUP') return !hasImageFill(n) && n.children.every(onlyShapes)
    return false
  }
  return (node as ChildrenMixin).children.every(onlyShapes) && hasVector
}

function hasImageFill(node: SceneNode): boolean {
  return 'fills' in node && Array.isArray(node.fills) && node.fills.some((p: Paint) => p.visible !== false && p.type === 'IMAGE')
}

// ---------- auto layout ----------

const JUSTIFY = {
  MIN: 'start', CENTER: 'center', MAX: 'end', SPACE_BETWEEN: 'between', SPACE_AROUND: 'around', SPACE_EVENLY: 'evenly',
} as const
const ALIGN = { MIN: 'start', CENTER: 'center', MAX: 'end', BASELINE: 'baseline' } as const

function layout(node: SceneNode, warn: Warn): IRLayout | undefined {
  if (!('layoutMode' in node) || node.layoutMode === 'NONE') return undefined
  if (node.layoutMode === 'GRID') {
    warn('Grid auto layout is not supported yet; children are positioned absolutely.')
    return undefined
  }
  const wrap = node.layoutWrap === 'WRAP'
  return {
    direction: node.layoutMode === 'HORIZONTAL' ? 'row' : 'col',
    gap: node.primaryAxisAlignItems.startsWith('SPACE_') ? 0 : r(node.itemSpacing), // spacing is automatic
    ...(wrap ? { crossGap: r(node.counterAxisSpacing ?? 0) } : {}),
    wrap,
    padding: [node.paddingTop, node.paddingRight, node.paddingBottom, node.paddingLeft].map(r) as IRLayout['padding'],
    justify: JUSTIFY[node.primaryAxisAlignItems],
    align: ALIGN[node.counterAxisAlignItems],
  }
}

// ---------- style ----------

function style(node: SceneNode, warn: Warn): IRStyle {
  const s: IRStyle = {}

  // Text fills are the text color, handled in text().
  if ('fills' in node && node.type !== 'TEXT') {
    const fills = paints(node.fills, node, warn)
    if (fills.length) s.fills = fills
  }

  const border = stroke(node, warn)
  if (border) s.border = border

  if (node.type === 'ELLIPSE') s.radius = 'ellipse'
  else if ('cornerRadius' in node) {
    if (node.cornerRadius === figma.mixed && 'topLeftRadius' in node) {
      s.radius = [node.topLeftRadius, node.topRightRadius, node.bottomRightRadius, node.bottomLeftRadius].map(r) as [number, number, number, number]
    } else if (typeof node.cornerRadius === 'number' && node.cornerRadius > 0) {
      s.radius = r(node.cornerRadius)
    }
  }

  if ('effects' in node) {
    const shadows: IRShadow[] = []
    for (const e of node.effects) {
      if (!e.visible) continue
      if (e.type === 'DROP_SHADOW' || e.type === 'INNER_SHADOW') {
        shadows.push({
          inset: e.type === 'INNER_SHADOW',
          x: r(e.offset.x),
          y: r(e.offset.y),
          blur: r(e.radius),
          spread: r(e.spread ?? 0),
          color: toHex(e.color, e.color.a),
        })
      } else if (e.type === 'LAYER_BLUR') s.blur = r(e.radius)
      else if (e.type === 'BACKGROUND_BLUR') s.backdropBlur = r(e.radius)
      else warn(`${e.type} effect is not supported yet.`)
    }
    if (shadows.length) s.shadows = shadows
  }

  if ('clipsContent' in node && node.clipsContent && 'children' in node && node.children.length) s.clip = true
  return s
}

function paints(list: readonly Paint[] | PluginAPI['mixed'], node: SceneNode, warn: Warn): IRPaint[] {
  if (list === figma.mixed) {
    warn('Mixed paints are not supported.')
    return []
  }
  const out: IRPaint[] = []
  for (const p of list) {
    if (p.visible === false) continue
    const opacity = p.opacity ?? 1
    if (p.type === 'SOLID') {
      out.push({ type: 'solid', color: toHex(p.color, opacity) })
    } else if (p.type === 'GRADIENT_LINEAR') {
      out.push({
        type: 'linear-gradient',
        angle: gradientAngle(p.gradientTransform, node.width, node.height),
        stops: p.gradientStops.map((s) => ({ color: toHex(s.color, s.color.a * opacity), position: r(s.position) })),
      })
    } else if (p.type === 'IMAGE') {
      if (!p.imageHash) continue
      const leaf = !('children' in node) || node.children.length === 0
      if (p.scaleMode === 'FIT') out.push({ type: 'image', asset: `image:${p.imageHash}`, fit: 'contain' })
      else if (p.scaleMode === 'CROP' && leaf) out.push({ type: 'image', asset: `node:${node.id}`, fit: 'cover' })
      else {
        if (p.scaleMode !== 'FILL') warn(`Image ${p.scaleMode} mode is approximated with "cover".`)
        out.push({ type: 'image', asset: `image:${p.imageHash}`, fit: 'cover' })
      }
    } else {
      warn(`${p.type} paint is not supported yet; skipped.`)
    }
  }
  return out
}

function stroke(node: SceneNode, warn: Warn): IRBorder | undefined {
  if (!('strokes' in node) || node.type === 'LINE' || node.type === 'TEXT') return undefined
  const color = lastSolid(paints(node.strokes, node, warn))
  if (!color) return undefined

  let width: IRBorder['width']
  if (node.strokeWeight === figma.mixed && 'strokeTopWeight' in node) {
    width = [node.strokeTopWeight, node.strokeRightWeight, node.strokeBottomWeight, node.strokeLeftWeight].map(r) as [number, number, number, number]
  } else if (typeof node.strokeWeight === 'number' && node.strokeWeight > 0) {
    width = r(node.strokeWeight)
  } else return undefined

  return {
    color: color.color,
    width,
    align: node.strokeAlign.toLowerCase() as IRBorder['align'],
    dashed: 'dashPattern' in node && node.dashPattern.length > 0,
  }
}

// ---------- text ----------

const TEXT_ALIGN = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFIED: 'justify' } as const

function text(node: TextNode, warn: Warn): Pick<IRText, 'align' | 'maxLines' | 'spans'> {
  const segments = node.getStyledTextSegments([
    'fontName', 'fontSize', 'fontWeight', 'fills', 'lineHeight', 'letterSpacing', 'textDecoration', 'textCase', 'hyperlink',
  ])
  return {
    align: TEXT_ALIGN[node.textAlignHorizontal],
    ...(node.textTruncation === 'ENDING' && node.maxLines ? { maxLines: node.maxLines } : {}),
    spans: segments.map((s) => {
      const style: IRTextStyle = {
        family: s.fontName.family,
        weight: s.fontWeight,
        italic: /italic|oblique/i.test(s.fontName.style),
        size: r(s.fontSize),
        lineHeight: s.lineHeight.unit === 'AUTO' ? 'auto' : { unit: s.lineHeight.unit === 'PIXELS' ? 'px' : '%', value: r(s.lineHeight.value) },
        letterSpacing: { unit: s.letterSpacing.unit === 'PIXELS' ? 'px' : '%', value: r(s.letterSpacing.value) },
      }
      const fill = paints(s.fills, node, warn)
      const color = lastSolid(fill)
      if (color) style.color = color.color
      if (fill.some((p) => p.type !== 'solid')) warn('Only solid text colors are supported.')
      if (s.textDecoration === 'UNDERLINE') style.decoration = 'underline'
      if (s.textDecoration === 'STRIKETHROUGH') style.decoration = 'line-through'
      if (s.textCase === 'UPPER') style.case = 'upper'
      else if (s.textCase === 'LOWER') style.case = 'lower'
      else if (s.textCase === 'TITLE') style.case = 'title'
      else if (s.textCase !== 'ORIGINAL') warn(`Text case ${s.textCase} is not supported yet.`)
      if (s.hyperlink?.type === 'URL') style.link = { type: 'url', url: s.hyperlink.value, newTab: true }
      else if (s.hyperlink?.type === 'NODE') {
        const l = pageLink(s.hyperlink.value, warn)
        if (l) style.link = l
      }
      return { text: s.characters, style }
    }),
  }
}
