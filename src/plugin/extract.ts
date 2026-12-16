// Figma nodes -> IR. The only module (besides code.ts/dump.ts) that touches figma.*.

import { linesIn } from '../core/fonts.ts'
import { SPRING_PRESETS, springEasing } from '../core/generate/spring.ts'
import {
  childNodes,
  type IRAnimation,
  type IRBase,
  type IRBorder,
  type IRBox,
  type IRCell,
  type IRDocument,
  type IRLayout,
  type IRLink,
  type IRNode,
  type IROverlay,
  type IRPage,
  type IRPaint,
  type IRRole,
  type IRShadow,
  type IRState,
  type IRStyle,
  type IRSvg,
  type IRSwitch,
  type IRText,
  type IRTextStyle,
  type IRTrack,
  type IRWarning,
  type Sizing,
  type WarningCategory,
} from '../core/ir.ts'
import { parseNotation } from '../core/notation.ts'
import { planPages, titleOf } from '../core/pages.ts'
import { conicGeometry, gradientAngle, isNoopMultiply, radialGeometry, toHex } from '../core/paint.ts'
import { pascal, slugify } from '../core/slug.ts'

type Warn = (message: string, category?: WarningCategory) => void

const r = (n: number) => Math.round(n * 100) / 100

// Figma's sandbox may predate Array.prototype.at/findLast, so keep to older built-ins.
const lastSolid = (list: IRPaint[]) => list.filter((p) => p.type === 'solid').pop() as Extract<IRPaint, { type: 'solid' }> | undefined

const VECTOR_TYPES = new Set(['VECTOR', 'BOOLEAN_OPERATION', 'STAR', 'POLYGON'])
const BOX_TYPES = new Set(['FRAME', 'GROUP', 'COMPONENT', 'INSTANCE', 'RECTANGLE', 'ELLIPSE'])

// ---------- document ----------

// Per-extractDocument() state.
// ponytail: module state instead of threading a context through every helper.
let routes = new Map<string, string>() // page frame id -> route
let overlayNames = new Map<string, string>() // overlay frame id -> component name
// Variant switches being extracted, innermost last: variant component id -> state index.
// Color variables and styles met while extracting ("var:<id>", "style:<id>"); named at the end.
let tokenRefs = new Set<string>()
const tokenRef = (ref: string | undefined) => {
  if (ref) tokenRefs.add(ref)
  return ref
}
// A paint bound to a color variable, or a layer's color style when it has a single solid paint.
const styleRef = (id: string | typeof figma.mixed | undefined) => (typeof id === 'string' && id ? `style:${id}` : undefined)

// Variable modes named light or dark ("Light", "Dark mode"), for "Set variable mode" clicks.
let schemeModes = new Map<string, 'light' | 'dark'>()

let switches: { setId: string; key: string; states: Map<string, number> }[] = []
let switchCount = 0

const CLICK_TRIGGERS = new Set(['ON_CLICK', 'ON_PRESS'])
const TIMER_TRIGGERS = new Set(['AFTER_TIMEOUT'])
const SWITCH_TRIGGERS = new Set([...CLICK_TRIGGERS, ...TIMER_TRIGGERS])

function clickActions(node: SceneNode, triggers = CLICK_TRIGGERS): Action[] {
  if (!('reactions' in node)) return []
  return node.reactions.flatMap((reaction) => {
    if (!reaction.trigger || !triggers.has(reaction.trigger.type)) return [] // hover: stateVariant; drag: not supported
    const actions = reaction.actions ?? (reaction.action ? [reaction.action] : [])
    // "While pressing → Change to" is a pressed look (stateVariant), not a click.
    return reaction.trigger.type === 'ON_PRESS' ? actions.filter((a) => navigationOf(a) !== 'CHANGE_TO') : actions
  })
}

const navigationOf = (a: Action): string => (a.type === 'NODE' ? a.navigation : '')

// Destination ids of NODE actions with the given navigations, in a layer and all its descendants.
function destinations(root: SceneNode, navigations: string[], triggers = CLICK_TRIGGERS): string[] {
  const nodes: SceneNode[] = [root, ...('findAll' in root ? root.findAll((n) => 'reactions' in n && n.reactions.length > 0) : [])]
  const out: string[] = []
  for (const n of nodes) {
    for (const a of clickActions(n, triggers)) {
      if (a.type === 'NODE' && a.destinationId && navigations.includes(navigationOf(a))) out.push(a.destinationId)
    }
  }
  return out
}

// Frames opened as overlays from the exported frames, and from those overlays in turn.
async function collectOverlays(frames: FrameNode[]): Promise<FrameNode[]> {
  const found = new Map<string, FrameNode>()
  const queue: SceneNode[] = [...frames]
  while (queue.length) {
    for (const id of destinations(queue.pop()!, ['OVERLAY', 'SWAP'])) {
      if (found.has(id)) continue
      const target = await figma.getNodeByIdAsync(id)
      if (target?.type !== 'FRAME') continue
      found.set(id, target)
      queue.push(target)
    }
  }
  return [...found.values()]
}

// How each overlay opens, from the first button that opens it: its "Manual" position and its animation
// (or from a button swapping to it in another overlay: its animation).
function overlayOpenings(frames: FrameNode[], overlays: FrameNode[]): Map<string, Pick<IROverlay, 'offset' | 'animation'>> {
  const width = new Map(overlays.map((o) => [o.id, o.width]))
  const out = new Map<string, Pick<IROverlay, 'offset' | 'animation'>>()
  for (const frame of [...frames, ...overlays]) {
    const nodes: SceneNode[] = [frame, ...frame.findAll((n) => 'reactions' in n && n.reactions.length > 0)]
    for (const n of nodes) {
      for (const a of clickActions(n)) {
        const navigation = navigationOf(a)
        if (a.type !== 'NODE' || !a.destinationId || (navigation !== 'OVERLAY' && navigation !== 'SWAP')) continue
        if (out.has(a.destinationId) || !width.has(a.destinationId)) continue
        const opening: Pick<IROverlay, 'offset' | 'animation'> = {}
        const animation = overlayAnimation(a.transition)
        if (animation) opening.animation = animation
        // Figma stores the position relative to the button that opens it; the page needs it relative to the frame.
        const button = n.absoluteBoundingBox
        const page = frame.absoluteBoundingBox
        if (navigation === 'OVERLAY' && a.overlayRelativePosition && button && page) {
          const x = a.overlayRelativePosition.x + button.x - page.x
          const y = a.overlayRelativePosition.y + button.y - page.y
          opening.offset = { x: r(x), y: r(y), full: Math.abs(x) <= 1 && Math.abs(width.get(a.destinationId)! - frame.width) <= 1 }
        }
        out.set(a.destinationId, opening)
      }
    }
  }
  return out
}

// How the prototype brings each page in: the transition of the first link (or timer) leading to it.
function pageTransitions(frames: FrameNode[]): Map<string, IRAnimation> {
  const out = new Map<string, IRAnimation>()
  for (const frame of frames)
    for (const n of [frame, ...frame.findAll((n) => 'reactions' in n && n.reactions.length > 0)])
      for (const a of clickActions(n, SWITCH_TRIGGERS)) {
        if (a.type !== 'NODE' || !a.destinationId || navigationOf(a) !== 'NAVIGATE' || out.has(a.destinationId)) continue
        const animation = overlayAnimation(a.transition)
        if (animation) out.set(a.destinationId, animation)
      }
  return out
}

const SCROLL = { NONE: undefined, HORIZONTAL: 'x', VERTICAL: 'y', BOTH: 'both' } as const

// Figma's direction is where the overlay moves: "Move in ←" (LEFT) comes in from the right.
const FROM = { LEFT: 'right', RIGHT: 'left', TOP: 'bottom', BOTTOM: 'top' } as const
const EASING: Record<string, string> = {
  EASE_IN: 'ease-in',
  EASE_OUT: 'ease-out',
  EASE_IN_AND_OUT: 'ease-in-out',
  LINEAR: 'linear',
  EASE_IN_BACK: 'cubic-bezier(0.3,-0.05,0.7,-0.5)',
  EASE_OUT_BACK: 'cubic-bezier(0.45,1.45,0.8,1)',
  EASE_IN_AND_OUT_BACK: 'cubic-bezier(0.7,-0.4,0.4,1.4)',
}

// The transition's curve in CSS.
function easingOf(t: Transition): string {
  const b = t.easing.easingFunctionCubicBezier
  // Figma keeps the points as 32-bit floats (0.2 is 0.20000000298…): rounded back to what was typed.
  if (t.easing.type === 'CUSTOM_CUBIC_BEZIER' && b) return `cubic-bezier(${[b.x1, b.y1, b.x2, b.y2].map((v) => +v.toFixed(3)).join(',')})`
  // Springs (Gentle, Quick, Bouncy, Slow, custom): their physics; the generator draws the curve.
  const spring = t.easing.easingFunctionSpring
  const preset = SPRING_PRESETS[t.easing.type.toLowerCase()]
  if (spring && (preset || t.easing.type === 'CUSTOM_SPRING')) return springEasing([spring.mass, spring.stiffness, spring.damping])
  if (preset) return springEasing(preset)
  return EASING[t.easing.type] ?? 'ease-out'
}

function overlayAnimation(t: Transition | null): IROverlay['animation'] {
  if (!t?.duration) return undefined
  const easing = easingOf(t)
  const duration = Math.round(t.duration * 1000)
  return 'direction' in t ? { kind: 'move', from: FROM[t.direction], duration, easing } : { kind: 'fade', duration, easing }
}

const OVERLAY_POSITION = {
  CENTER: 'center',
  TOP_LEFT: 'top-left',
  TOP_CENTER: 'top-center',
  TOP_RIGHT: 'top-right',
  BOTTOM_LEFT: 'bottom-left',
  BOTTOM_CENTER: 'bottom-center',
  BOTTOM_RIGHT: 'bottom-right',
  MANUAL: 'manual',
} as const

// Top-level frames of the page, looking inside sections. Names starting with "_" are skipped.
function collectFrames(parent: PageNode | SectionNode): FrameNode[] {
  return parent.children.flatMap((n) => {
    if (!n.visible || n.name.startsWith('_')) return []
    if (n.type === 'SECTION') return collectFrames(n)
    return n.type === 'FRAME' ? [n] : []
  })
}

// Selected top-level frames, or all of them when nothing is selected.
// Frames used as overlays become overlay components instead of pages.
// `useSelection: false`: always the whole page (the panel's checks).
export async function extractDocument(useSelection = true): Promise<IRDocument> {
  const page = figma.currentPage
  let frames = collectFrames(page)
  if (useSelection && page.selection.length) {
    const selected = new Set(page.selection.map((n) => n.id))
    frames = frames.filter((f) => selected.has(f.id))
    if (!frames.length) throw new Error('Select top-level frames to export, or clear the selection to export the whole page.')
  }

  const overlayFrames = await collectOverlays(frames)
  const overlayIds = new Set(overlayFrames.map((f) => f.id))
  frames = frames.filter((f) => !overlayIds.has(f.id))
  if (!frames.length) throw new Error('No frames to export on this page.')

  const plan = planPages(
    frames.map((f) => ({ id: f.id, name: f.name, width: f.width })),
    page.flowStartingPoints.map((p) => p.nodeId),
  )
  const warnings: IRWarning[] = [...plan.warnings]
  routes = new Map(plan.pages.map((p) => [p.id, p.route]))
  const used = new Set<string>()
  overlayNames = new Map(
    overlayFrames.map((f) => {
      const base = pascal(titleOf(f.name), 'Overlay')
      let name = base
      for (let n = 2; used.has(name); n++) name = `${base}${n}`
      used.add(name)
      return [f.id, name]
    }),
  )
  switches = []
  tokenRefs = new Set()
  switchCount = 0
  schemeModes = new Map()
  for (const c of await figma.variables.getLocalVariableCollectionsAsync())
    for (const m of c.modes) {
      const scheme = /dark/i.test(m.name) ? 'dark' : /light/i.test(m.name) ? 'light' : undefined
      if (scheme) schemeModes.set(m.modeId, scheme)
    }

  const pages: IRPage[] = []
  const transitions = pageTransitions(frames)
  for (let i = 0; i < frames.length; i++) {
    const transition = transitions.get(frames[i].id)
    pages.push({ ...plan.pages[i], root: (await extractNode(frames[i], null, warnings)) as IRBox, ...(transition ? { transition } : {}) })
  }

  const overlays: IROverlay[] = []
  const openings = overlayOpenings(frames, overlayFrames)
  for (const f of overlayFrames) {
    const position = OVERLAY_POSITION[f.overlayPositionType]
    const { offset: placed, animation } = openings.get(f.id) ?? {}
    const offset = position === 'manual' ? placed : undefined
    if (position === 'manual' && !offset) {
      warnings.push({ nodeId: f.id, nodeName: f.name, message: 'Manual overlay position is approximated as top-left.' })
    }
    overlays.push({
      id: f.id,
      name: overlayNames.get(f.id)!,
      position,
      ...(offset ? { offset } : {}),
      ...(animation ? { animation } : {}),
      ...(f.overlayBackground.type === 'SOLID_COLOR' ? { backdrop: toHex(f.overlayBackground.color, f.overlayBackground.color.a) } : {}),
      closeOnOutside: f.overlayBackgroundInteraction === 'CLOSE_ON_CLICK_OUTSIDE',
      root: (await extractNode(f, null, warnings)) as IRBox,
    })
  }

  const tokens = await tokenNames()
  const schemes = await colorSchemes()
  return { pages, overlays, warnings, tokens, ...(Object.keys(schemes).length ? { schemes } : {}) }
}

// Color variables whose collection has a light and a dark mode (by name: "Light", "Dark mode"):
// the value in each, so the prototype's "Set variable mode" buttons can switch them.
async function colorSchemes(): Promise<NonNullable<IRDocument['schemes']>> {
  const out: NonNullable<IRDocument['schemes']> = {}
  const valueIn = async (id: string, scheme: RegExp, depth = 0): Promise<string | undefined> => {
    const v = await figma.variables.getVariableByIdAsync(id)
    const c = v && (await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId))
    if (!v || !c || depth > 5) return undefined
    const mode = c.modes.find((m) => scheme.test(m.name))?.modeId ?? c.defaultModeId
    const value = v.valuesByMode[mode]
    if (typeof value === 'object' && 'type' in value && value.type === 'VARIABLE_ALIAS') return valueIn(value.id, scheme, depth + 1)
    return typeof value === 'object' && 'r' in value ? toHex(value, 'a' in value ? value.a : 1) : undefined
  }
  for (const ref of tokenRefs) {
    if (!ref.startsWith('var:')) continue
    try {
      const v = await figma.variables.getVariableByIdAsync(ref.slice(4))
      const c = v && (await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId))
      if (!c?.modes.some((m) => /dark/i.test(m.name)) || !c.modes.some((m) => /light/i.test(m.name))) continue
      const light = await valueIn(v!.id, /light/i)
      const dark = await valueIn(v!.id, /dark/i)
      if (light && dark && light !== dark) out[ref] = { light, dark }
    } catch {
      // not readable from this file
    }
  }
  return out
}

// Figma names of the color variables and styles used ("Colors/Primary"); the generator turns them
// into @theme colors. Library ones the file can't read are left out (their colors stay as values).
async function tokenNames(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const ref of tokenRefs) {
    const id = ref.slice(ref.indexOf(':') + 1)
    try {
      const named = ref.startsWith('var:') ? await figma.variables.getVariableByIdAsync(id) : await figma.getStyleByIdAsync(id)
      if (named?.name) out[ref] = named.name
    } catch {
      // not readable from this file
    }
  }
  return out
}

// ---------- nodes ----------

async function extractNode(node: SceneNode, parent: SceneNode | null, warnings: IRWarning[], asState = false): Promise<IRNode | null> {
  if (!node.visible) return null
  const warn: Warn = (message, category) => warnings.push({ nodeId: node.id, nodeName: node.name, message, category })

  if ('isMask' in node && node.isMask) warn('Masks are not supported yet; the mask layer is rendered as a normal layer.')

  if (node.type === 'INSTANCE' && !asState) {
    const sw = await variantSwitch(node, parent, warnings)
    if (sw) return sw
  }

  if (node.type === 'TEXT') return { kind: 'text', ...base(node, parent, warn), ...text(node, warn) }

  if (isSvg(node)) {
    // Nothing of it shows in the design (clipped away by a frame): an empty box keeps its place.
    if ('absoluteRenderBounds' in node && !node.absoluteRenderBounds)
      return { kind: 'box', ...base(node, parent, warn, true), style: {}, children: [] }
    const color = iconColor(node)
    return { kind: 'svg', ...visiblePart(node, base(node, parent, warn, true)), asset: `svg:${node.id}`, ...(color ? { color } : {}) }
  }

  // A rotated layer without text (a tilted photo, a decoration): one picture of what it covers on
  // screen, the rotation baked in like an SVG's. Its own look is in the picture too.
  // Rotated text keeps being text and turns with CSS rotate (base).
  if ('rotation' in node && Math.abs(node.rotation) > 0.01 && !hasText(node))
    return { kind: 'image', ...base(node, parent, warn, true), style: {}, asset: `baked:${node.id}`, fit: 'cover' }

  if (node.type === 'LINE') return line(node, parent, warn)

  if (!BOX_TYPES.has(node.type)) {
    warn(`${node.type} layers are not supported yet; skipped.`)
    return null
  }

  const b = base(node, parent, warn)
  let children = 'children' in node ? node.children.filter((c) => c.visible) : []
  // A mask group: the layers show through the bottom one's shape, and the group is that shape's box.
  // ponytail: a rectangle or ellipse only (clip + radius); a vector-shaped mask stays a normal layer.
  const mask = node.type === 'GROUP' ? children[0] : undefined
  if (mask && 'isMask' in mask && mask.isMask && (mask.type === 'RECTANGLE' || mask.type === 'ELLIPSE') && !mask.rotation) {
    children = children.slice(1)
    b.style = { ...b.style, clip: true, radius: style(mask, warn).radius }
  }
  const fills = b.style.fills ?? []
  const top = fills[fills.length - 1]

  // A leaf whose top fill is an image is an <img>, not a box with a background.
  if (!children.length && top?.type === 'image') {
    const rest = fills.slice(0, -1)
    return {
      kind: 'image',
      ...b,
      style: { ...b.style, fills: rest.length ? rest : undefined },
      asset: top.asset,
      fit: top.fit,
      ...(top.video ? { video: top.video } : {}),
    }
  }

  // "Fix position when scrolling": the frame's last children (the top of the layer list) stay put.
  const all = 'children' in node ? node.children : []
  const fixedFrom = 'numberOfFixedChildren' in node && node.numberOfFixedChildren ? all.length - node.numberOfFixedChildren : all.length
  // Sequential on purpose: the switch stack is shared state.
  const kids: IRNode[] = []
  for (const c of children) {
    const n = await extractNode(c, node, warnings)
    if (n && all.indexOf(c) >= fixedFrom) n.fixed = true
    if (n) kids.push(n)
  }
  const box: IRBox = { kind: 'box', ...b, layout: layout(node), children: kids }
  if (node.type === 'INSTANCE') {
    const main = await node.getMainComponentAsync()
    if (main) box.component = main.parent?.type === 'COMPONENT_SET' ? main.parent.name : main.name
  }
  if ((node.type === 'INSTANCE' || node.type === 'COMPONENT') && !inStateVariant) {
    const hover = await stateVariant(node, HOVER_TRIGGERS, box, parent, warnings)
    const press = await stateVariant(node, PRESS_TRIGGERS, box, parent, warnings)
    if (hover) box.hover = hover
    if (press) box.press = press
  }
  return box
}

// ---------- hover and press states ("While hovering / pressing → Change to") ----------

const HOVER_TRIGGERS = new Set(['ON_HOVER', 'MOUSE_ENTER'])
const PRESS_TRIGGERS = new Set(['ON_PRESS', 'MOUSE_DOWN'])
let inStateVariant = false // extracting a hover/press variant: no states of its own

const mouseDelay = (t: Trigger | null) => (t && (t.type === 'MOUSE_ENTER' || t.type === 'MOUSE_LEAVE') ? Math.round(t.delay * 1000) : 0)

async function stateVariant(
  node: InstanceNode | ComponentNode,
  triggers: Set<string>,
  box: IRBox,
  parent: SceneNode | null,
  warnings: IRWarning[],
): Promise<IRState | undefined> {
  for (const reaction of node.reactions) {
    if (!reaction.trigger || !triggers.has(reaction.trigger.type)) continue
    for (const a of reaction.actions ?? (reaction.action ? [reaction.action] : [])) {
      if (a.type !== 'NODE' || a.navigation !== 'CHANGE_TO' || !a.destinationId) continue
      const variant = await figma.getNodeByIdAsync(a.destinationId)
      if (variant?.type !== 'COMPONENT') continue
      inStateVariant = true
      try {
        const state = await extractNode(variant, parent, warnings, true)
        if (!state) return undefined
        // A variant lives in its component set; place it where this layer is, with its texts.
        Object.assign(state, { x: box.x, y: box.y, sizing: box.sizing, absolute: box.absolute, constraints: box.constraints })
        if (node.type === 'INSTANCE') applyTextOverrides(state, await textOverrides(node, variant))
        const t = a.transition && 'duration' in a.transition ? a.transition : null
        const ms = t ? Math.round(t.duration * 1000) : 0
        const out: IRState = t && ms ? { node: state, duration: ms, easing: easingOf(t) } : { node: state }
        // "Mouse enter" after a delay; "Mouse leave" on the variant, after a delay, going back.
        const delay = mouseDelay(reaction.trigger)
        const back = variant.reactions.find((v) => v.trigger?.type === 'MOUSE_LEAVE')
        const leaveDelay = back ? mouseDelay(back.trigger) : 0
        if (delay) out.delay = delay
        if (leaveDelay) out.leaveDelay = leaveDelay
        return out
      } finally {
        inStateVariant = false
      }
    }
  }
  return undefined
}

// ---------- variants ("Change to") ----------

// An instance whose variants are switched by clicks inside it becomes a switch with one
// state per reachable variant. Text overrides of the instance carry over to every state.
async function variantSwitch(instance: InstanceNode, parent: SceneNode | null, warnings: IRWarning[]): Promise<IRSwitch | null> {
  const main = await instance.getMainComponentAsync()
  const set = main?.parent
  if (!main || set?.type !== 'COMPONENT_SET' || switches.some((s) => s.setId === set.id)) return null

  const variants = new Map(set.children.map((c) => [c.id, c as ComponentNode]))
  // Clicks and "After delay" (a carousel that moves on by itself) switch variants.
  const targets = (root: SceneNode) => destinations(root, ['CHANGE_TO'], SWITCH_TRIGGERS).filter((id) => variants.has(id))
  if (!targets(instance).length) return null

  // Every variant reachable, starting from the instance's own.
  const order = [main.id]
  for (let i = 0; i < order.length; i++) {
    const from = i === 0 ? instance : variants.get(order[i])!
    for (const id of targets(from)) if (!order.includes(id)) order.push(id)
  }

  const key = `state${++switchCount}`
  switches.push({ setId: set.id, key, states: new Map(order.map((id, i) => [id, i])) })
  try {
    const first = await extractNode(instance, parent, warnings, true)
    if (!first) return null
    const states: IRNode[] = [first]
    for (const id of order.slice(1)) {
      const state = await extractNode(variants.get(id)!, parent, warnings, true)
      if (!state) continue
      // A variant lives in its component set; place it where the instance is.
      Object.assign(state, { x: first.x, y: first.y, sizing: first.sizing, absolute: first.absolute, constraints: first.constraints })
      applyTextOverrides(state, await textOverrides(instance, variants.get(id)!))
      states.push(state)
    }
    const { id, name, x, y, width, height, sizing, absolute, constraints } = first
    return { kind: 'switch', id, name, x, y, width, height, sizing, absolute, constraints, style: {}, key, states }
  } finally {
    switches.pop()
  }
}

// Layer-name path below `root`, e.g. "Label/Text".
function namePath(node: BaseNode, root: BaseNode): string {
  const names: string[] = []
  for (let n: BaseNode | null = node; n && n.id !== root.id; n = n.parent) names.unshift(n.name)
  return names.join('/')
}

// Texts that differ from the main component's. (Not `instance.overrides`: Figma leaves it empty for
// some edited instances.)
// The instance's texts for another of its variants: those it changed, and the variant's texts bound to
// a text property ("Body" of an accordion, set on the collapsed instance where that layer isn't drawn).
async function textOverrides(instance: InstanceNode, variant: ComponentNode): Promise<Map<string, string>> {
  const main = await instance.getMainComponentAsync()
  const texts = (root: SceneNode & ChildrenMixin) =>
    root.findAllWithCriteria({ types: ['TEXT'] }).map((t) => [namePath(t, root), t.characters] as const)
  const own = new Map(main ? texts(main) : [])
  const out = new Map(texts(instance).filter(([path, chars]) => own.get(path) !== chars))
  const props = instance.componentProperties
  for (const t of variant.findAllWithCriteria({ types: ['TEXT'] })) {
    const value = props[t.componentPropertyReferences?.characters ?? '']?.value
    if (typeof value === 'string') out.set(namePath(t, variant), value)
  }
  return out
}

function applyTextOverrides(root: IRNode, overrides: Map<string, string>) {
  if (!overrides.size) return
  const walk = (n: IRNode, path: string) => {
    if (n.kind === 'text' && overrides.has(path)) {
      // ponytail: per-character styling of the override is lost; the first span's style wins.
      n.spans = [{ text: overrides.get(path)!, style: n.spans[0].style }]
    }
    for (const c of childNodes(n)) walk(c, path ? `${path}/${c.name}` : c.name)
  }
  for (const c of childNodes(root)) walk(c, c.name)
}

// Geometry, sizing and style shared by every node kind.
function base(node: SceneNode, parent: SceneNode | null, warn: Warn, baked = false) {
  const box = node.absoluteBoundingBox ?? { x: 0, y: 0, width: node.width, height: node.height }
  const pbox = parent?.absoluteBoundingBox

  // SVG exports bake rotation in, so their size is the bounding box. Otherwise the layer keeps its own
  // size and turns around its center, which is the bounding box's center.
  // ponytail: in auto layout CSS lays it out unturned (Figma uses the turned box); children of a turned
  // frame are placed by their page positions.
  const rotation = !baked && 'rotation' in node && Math.abs(node.rotation) > 0.01 ? -node.rotation : 0
  const dx = rotation ? (box.width - node.width) / 2 : 0
  const dy = rotation ? (box.height - node.height) / 2 : 0

  const parentHasLayout = !!parent && 'layoutMode' in parent && parent.layoutMode !== 'NONE'
  const positioning = 'layoutPositioning' in node ? node.layoutPositioning : 'AUTO'
  const absolute = !!parent && (!parentHasLayout || positioning === 'ABSOLUTE')

  return {
    id: node.id,
    name: node.name,
    x: pbox ? r(box.x - pbox.x + dx) : 0,
    y: pbox ? r(box.y - pbox.y + dy) : 0,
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
    ...('targetAspectRatio' in node && node.targetAspectRatio
      ? { ratio: [r(node.targetAspectRatio.x), r(node.targetAspectRatio.y)] as [number, number] }
      : {}),
    ...(rotation ? { rotation: r(rotation) } : {}),
    style: style(node, warn),
    link: link(node, warn),
    timer: timer(node, warn),
    role: role(node, warn),
    ...(!absolute && parent && 'layoutMode' in parent && parent.layoutMode === 'GRID' && 'gridRowAnchorIndex' in node
      ? { cell: cell(node as SceneNode & GridChildrenMixin) }
      : {}),
  }
}

const SELF = { MIN: 'start', CENTER: 'center', MAX: 'end', AUTO: 'auto' } as const

function cell(n: SceneNode & GridChildrenMixin): IRCell {
  return {
    row: n.gridRowAnchorIndex,
    col: n.gridColumnAnchorIndex,
    rowSpan: n.gridRowSpan,
    colSpan: n.gridColumnSpan,
    justify: SELF[n.gridChildHorizontalAlign],
    align: SELF[n.gridChildVerticalAlign],
  }
}

function role(node: SceneNode, warn: Warn): IRRole | undefined {
  const { role, problems } = parseNotation(node.name)
  problems.forEach((p) => warn(p, 'notation'))
  return role
}

// ---------- prototype ----------

function pageLink(destinationId: string, warn: Warn): IRLink | undefined {
  const route = routes.get(destinationId)
  if (route) return { type: 'page', route }
  warn('Link target is not one of the exported frames; link skipped.', 'prototype')
  return undefined
}

function stateLink(destinationId: string, warn: Warn): IRLink | undefined {
  for (let i = switches.length - 1; i >= 0; i--) {
    const value = switches[i].states.get(destinationId)
    if (value !== undefined) return { type: 'state', key: switches[i].key, value }
  }
  warn('"Change to" target is not a variant of an enclosing instance; skipped.', 'prototype')
  return undefined
}

// The first supported click action of the layer's prototype reactions.
const link = (node: SceneNode, warn: Warn) => actionLink(clickActions(node), warn)

// "After delay" on a frame or variant: what happens once it has been shown that long.
function timer(node: SceneNode, warn: Warn): IRBase['timer'] {
  if (!('reactions' in node)) return undefined
  for (const reaction of node.reactions) {
    if (reaction.trigger?.type !== 'AFTER_TIMEOUT') continue
    const l = actionLink(clickActions(node, TIMER_TRIGGERS), warn)
    if (l) return { after: Math.round(reaction.trigger.timeout * 1000), link: l }
  }
  return undefined
}

// A click can also "Set variable mode": to a light or dark mode, the site's colors switch with it.
function actionLink(actions: Action[], warn: Warn): IRLink | undefined {
  const mode = actions.find((a): a is Extract<Action, { type: 'SET_VARIABLE_MODE' }> => a.type === 'SET_VARIABLE_MODE')
  const link = navigationLink(
    actions.filter((a) => a !== mode),
    warn,
  )
  if (!mode) return link
  const scheme = mode.variableModeId ? schemeModes.get(mode.variableModeId) : undefined
  if (!scheme) {
    warn('"Set variable mode" is supported for light and dark modes only; skipped.', 'prototype')
    return link
  }
  return { type: 'scheme', scheme, ...(link ? { also: link } : {}) }
}

function navigationLink(actions: Action[], warn: Warn): IRLink | undefined {
  for (const a of actions) {
    if (a.type === 'BACK') return { type: 'back' }
    if (a.type === 'CLOSE') return { type: 'close' }
    if (a.type === 'URL') return { type: 'url', url: a.url, newTab: a.openInNewTab ?? true }
    if (a.type !== 'NODE') {
      warn(`Prototype action "${a.type}" is not supported yet.`)
      continue
    }
    const navigation = navigationOf(a)
    const dest = a.destinationId
    if (!dest) continue
    let l: IRLink | undefined
    if (navigation === 'NAVIGATE') l = pageLink(dest, warn)
    else if (navigation === 'OVERLAY' || navigation === 'SWAP') {
      const overlay = overlayNames.get(dest)
      if (overlay) l = { type: 'overlay', overlay }
      else warn('Overlay target is not a frame; skipped.', 'prototype')
    } else if (navigation === 'SCROLL_TO') l = { type: 'scroll', target: dest }
    else if (navigation === 'CHANGE_TO') l = stateLink(dest, warn)
    else warn(`Prototype action "${navigation}" is not supported yet.`)
    if (l) return l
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

// Figma exports only the part of a layer inside its top-level frame (a background drawn past the
// page's bottom comes out shorter). The layer's box must match the exported picture, or the
// browser fits the shorter picture into the taller box and shifts it.
function visiblePart<T extends { x: number; y: number; width: number; height: number }>(node: SceneNode, b: T): T {
  let frame: BaseNode | null = node
  while (frame?.parent && frame.parent.type !== 'PAGE' && frame.parent.type !== 'SECTION') frame = frame.parent
  const box = node.absoluteBoundingBox
  const clip = frame && frame !== node && 'clipsContent' in frame && frame.clipsContent ? frame.absoluteBoundingBox : null
  if (!box || !clip) return b
  const left = Math.max(box.x, clip.x)
  const top = Math.max(box.y, clip.y)
  const right = Math.min(box.x + box.width, clip.x + clip.width)
  const bottom = Math.min(box.y + box.height, clip.y + clip.height)
  if (right <= left || bottom <= top) return b
  return { ...b, x: r(b.x + left - box.x), y: r(b.y + top - box.y), width: r(right - left), height: r(bottom - top) }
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
    if (VECTOR_TYPES.has(n.type)) {
      hasVector = true
      return true
    }
    if (n.type === 'ELLIPSE' || n.type === 'LINE') return true
    if (n.type === 'RECTANGLE') return !hasImageFill(n)
    if (n.type === 'FRAME' || n.type === 'GROUP') return !hasImageFill(n) && n.children.every(onlyShapes)
    return false
  }
  return (node as ChildrenMixin).children.every(onlyShapes) && hasVector
}

// An icon drawn in one color variable, solid and opaque, without effects: its color, so CSS can
// paint the shape and follow the variable's modes (light/dark). Anything else keeps its exported colors.
function iconColor(node: SceneNode): IRSvg['color'] {
  let found: SolidPaint | undefined
  const same = (n: SceneNode): boolean => {
    if (!n.visible) return true
    if (('opacity' in n && n.opacity < 1) || ('effects' in n && n.effects.some((e) => e.visible))) return false
    if ('blendMode' in n && !['NORMAL', 'PASS_THROUGH'].includes(n.blendMode)) return false
    const paints = [...('fills' in n && Array.isArray(n.fills) ? (n.fills as Paint[]) : []), ...('strokes' in n ? n.strokes : [])].filter(
      (p) => p.visible !== false,
    )
    for (const p of paints) {
      if (p.type !== 'SOLID' || (p.opacity ?? 1) < 1 || (p.blendMode && p.blendMode !== 'NORMAL') || !p.boundVariables?.color) return false
      if (found && found.boundVariables?.color?.id !== p.boundVariables.color.id) return false
      found = p
    }
    return !('children' in n) || n.children.every(same)
  }
  if (!same(node) || !found?.boundVariables?.color) return undefined
  return { color: toHex(found.color, 1), token: tokenRef(`var:${found.boundVariables.color.id}`) }
}

const hasText = (n: SceneNode): boolean => n.visible && (n.type === 'TEXT' || ('children' in n && n.children.some(hasText)))

function hasImageFill(node: SceneNode): boolean {
  return 'fills' in node && Array.isArray(node.fills) && node.fills.some((p: Paint) => p.visible !== false && p.type === 'IMAGE')
}

// ---------- auto layout ----------

const JUSTIFY = {
  MIN: 'start',
  CENTER: 'center',
  MAX: 'end',
  SPACE_BETWEEN: 'between',
  SPACE_AROUND: 'around',
  SPACE_EVENLY: 'evenly',
} as const
const ALIGN = { MIN: 'start', CENTER: 'center', MAX: 'end', BASELINE: 'baseline' } as const

function layout(node: SceneNode): IRLayout | undefined {
  if (!('layoutMode' in node) || node.layoutMode === 'NONE') return undefined
  const padding = [node.paddingTop, node.paddingRight, node.paddingBottom, node.paddingLeft].map(r) as IRLayout['padding']
  if (node.layoutMode === 'GRID') {
    const track = (t: GridTrackSize): IRTrack => ({
      type: t.type === 'FLEX' ? 'flex' : t.type === 'FIXED' ? 'fixed' : 'hug',
      value: r(t.value ?? 1),
    })
    const grid = { cols: node.gridColumnSizes.map(track), rows: node.gridRowSizes.map(track) }
    return {
      direction: 'row',
      gap: r(node.gridColumnGap),
      crossGap: r(node.gridRowGap),
      wrap: true,
      padding,
      justify: 'start',
      align: 'start',
      grid,
    }
  }
  const wrap = node.layoutWrap === 'WRAP'
  return {
    direction: node.layoutMode === 'HORIZONTAL' ? 'row' : 'col',
    gap: node.primaryAxisAlignItems.startsWith('SPACE_') ? 0 : r(node.itemSpacing), // spacing is automatic
    ...(wrap ? { crossGap: r(node.counterAxisSpacing ?? 0) } : {}),
    wrap,
    padding,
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
    const only = fills.length === 1 && fills[0].type === 'solid' ? fills[0] : undefined
    if (only && !only.token && 'fillStyleId' in node) {
      const token = tokenRef(styleRef(node.fillStyleId))
      if (token) only.token = token
    }
    if (fills.length) s.fills = fills
  }

  const border = stroke(node, warn)
  if (border) s.border = border

  if (node.type === 'ELLIPSE') s.radius = 'ellipse'
  else if ('cornerRadius' in node) {
    if (node.cornerRadius === figma.mixed && 'topLeftRadius' in node) {
      s.radius = [node.topLeftRadius, node.topRightRadius, node.bottomRightRadius, node.bottomLeftRadius].map(r) as [
        number,
        number,
        number,
        number,
      ]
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

  if ('clipsContent' in node && node.clipsContent && 'children' in node && node.children.length) {
    s.clip = true
    const scroll = 'overflowDirection' in node ? SCROLL[node.overflowDirection] : undefined
    if (scroll) s.scroll = scroll
  }
  return s
}

function paints(list: readonly Paint[] | PluginAPI['mixed'], node: SceneNode, warn: Warn): IRPaint[] {
  if (list === figma.mixed) {
    warn('Mixed paints are not supported.')
    return []
  }
  const out: IRPaint[] = []
  for (const p of list) {
    const opacity = p.opacity ?? 1
    if (p.visible === false || opacity === 0) continue // (a clear fill draws nothing: a hotspot's)
    if (p.type === 'SOLID') {
      if (isNoopMultiply(p.blendMode, toHex(p.color, opacity))) continue

      const token = tokenRef(p.boundVariables?.color ? `var:${p.boundVariables.color.id}` : undefined)
      out.push({ type: 'solid', color: toHex(p.color, opacity), ...(token ? { token } : {}) })
    } else if (p.type === 'GRADIENT_LINEAR') {
      out.push({
        type: 'linear-gradient',
        angle: gradientAngle(p.gradientTransform, node.width, node.height),
        stops: p.gradientStops.map((s) => ({ color: toHex(s.color, s.color.a * opacity), position: r(s.position) })),
      })
    } else if (p.type === 'GRADIENT_RADIAL') {
      const g = radialGeometry(p.gradientTransform, node.width, node.height)
      const f = (n: number) => Math.round(n * 10000) / 10000
      out.push({
        type: 'radial-gradient',
        center: [f(g.center[0]), f(g.center[1])],
        radius: [f(g.radius[0]), f(g.radius[1])],
        stops: p.gradientStops.map((s) => ({ color: toHex(s.color, s.color.a * opacity), position: r(s.position) })),
      })
    } else if (p.type === 'GRADIENT_ANGULAR') {
      const g = conicGeometry(p.gradientTransform, node.width, node.height)
      const f = (n: number) => Math.round(n * 10000) / 10000
      out.push({
        type: 'conic-gradient',
        center: [f(g.center[0]), f(g.center[1])],
        angle: g.angle,
        stops: p.gradientStops.map((s) => ({ color: toHex(s.color, s.color.a * opacity), position: r(s.position) })),
      })
    } else if (p.type === 'VIDEO') {
      // Plugins can't read the video itself: the layer as drawn is the poster, the file comes later.
      const video = `/videos/${slugify(titleOf(node.name)) || 'video'}.mp4`
      warn(`Video: put the file at public${video} (plugins can't export videos).`)
      out.push({ type: 'image', asset: `node:${node.id}`, fit: p.scaleMode === 'FIT' ? 'contain' : 'cover', video })
    } else if (p.type === 'IMAGE') {
      if (!p.imageHash) continue
      const leaf = !('children' in node) || node.children.length === 0
      if (p.scaleMode === 'FIT') out.push({ type: 'image', asset: `image:${p.imageHash}`, fit: 'contain' })
      else if (p.scaleMode === 'CROP' && leaf) out.push({ type: 'image', asset: `node:${node.id}`, fit: 'cover' })
      else if (p.scaleMode === 'CROP' && p.imageTransform && !p.imageTransform[0][1] && !p.imageTransform[1][0]) {
        // A background behind children: the transform maps the layer onto the part of the image it shows.
        const [[w, , x], [, h, y]] = p.imageTransform
        const f = (n: number) => Math.round(n * 10000) / 10000 // fractions of the image: 2 decimals would be a 1% shift
        out.push({ type: 'image', asset: `image:${p.imageHash}`, fit: 'cover', crop: { x: f(x), y: f(y), w: f(w), h: f(h) } })
      } else {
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
    width = [node.strokeTopWeight, node.strokeRightWeight, node.strokeBottomWeight, node.strokeLeftWeight].map(r) as [
      number,
      number,
      number,
      number,
    ]
  } else if (typeof node.strokeWeight === 'number' && node.strokeWeight > 0) {
    width = r(node.strokeWeight)
  } else return undefined

  const token = color.token ?? ('strokeStyleId' in node ? tokenRef(styleRef(node.strokeStyleId)) : undefined)
  return {
    color: color.color,
    ...(token ? { token } : {}),
    width,
    align: node.strokeAlign.toLowerCase() as IRBorder['align'],
    dashed: 'dashPattern' in node && node.dashPattern.length > 0,
  }
}

// ---------- text ----------

const TEXT_ALIGN = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFIED: 'justify' } as const

function text(node: TextNode, warn: Warn): Pick<IRText, 'align' | 'maxLines' | 'spans'> {
  const segments = node.getStyledTextSegments([
    'fontName',
    'fontSize',
    'fontWeight',
    'fills',
    'lineHeight',
    'letterSpacing',
    'textDecoration',
    'textCase',
    'hyperlink',
    'fillStyleId',
    'textStyleId',
  ])
  const spans = segments.map((s) => {
    const style: IRTextStyle = {
      family: s.fontName.family,
      weight: s.fontWeight,
      italic: /italic|oblique/i.test(s.fontName.style),
      size: r(s.fontSize),
      lineHeight:
        s.lineHeight.unit === 'AUTO' ? 'auto' : { unit: s.lineHeight.unit === 'PIXELS' ? 'px' : '%', value: r(s.lineHeight.value) },
      letterSpacing: { unit: s.letterSpacing.unit === 'PIXELS' ? 'px' : '%', value: r(s.letterSpacing.value) },
    }
    const fill = paints(s.fills, node, warn)
    const color = lastSolid(fill)
    if (color) style.color = color.color
    const colorToken = color?.token ?? (fill.length === 1 ? tokenRef(styleRef(s.fillStyleId)) : undefined)
    if (color && colorToken) style.colorToken = colorToken
    const textToken = tokenRef(styleRef(s.textStyleId))
    if (textToken) style.textToken = textToken
    const top = fill.at(-1)
    if (top?.type.endsWith('-gradient')) style.gradient = top
    else if (fill.some((p) => p.type === 'image')) warn('Image text fills are not supported; the text keeps its color.')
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
  })
  // "Truncate text" cuts at Max lines, or else at the bottom of a fixed-height box.
  const fixed = node.textAutoResize === 'NONE' || node.textAutoResize === 'TRUNCATE'
  const first = spans[0]?.style
  const fit = fixed && first ? linesIn(node.height, first.size, first.lineHeight) : undefined
  const maxLines = node.textTruncation === 'ENDING' ? (node.maxLines ?? fit) : undefined
  return { align: TEXT_ALIGN[node.textAlignHorizontal], ...(maxLines ? { maxLines } : {}), spans }
}
