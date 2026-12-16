// Text fields from the layer notation (docs/notation.md): "input:email", "textarea:message".
// Figma can't take typed text, so a box you type into is marked by its name. The box keeps its
// look and its placeholder text becomes the control. Markup only: what the field does (a form,
// validation, sending) is the developer's part. Pure.

import { childNodes, type IRBox, type IRNode, type IRRole, type IRText } from '../ir.ts'
import { type Attrs, attrs, INDENT } from './markup.ts'
import { colorValue, nodeClasses, placementClasses, textClasses, withoutBodyFont } from './tailwind.ts'
import type { RenderAt, RenderContext } from './vue.ts'

type FieldRole = Extract<IRRole, { type: 'field' }>

// Not taken from the design (a design shows one state); keyboard users need to see the focus.
// Drawn inside the box (negative offset): fields often sit in frames that clip their content.
const FOCUS = ['focus-within:outline-2', 'focus-within:-outline-offset-2', 'focus-within:outline-[#2563eb]']

function firstText(n: IRNode): IRText | null {
  if (n.kind === 'text') return n
  for (const c of childNodes(n)) {
    const t = firstText(c)
    if (t) return t
  }
  return null
}

// extra: classes from the caller (hidden at the widths of other designs).
export function renderField(
  node: IRNode,
  role: FieldRole,
  parent: IRBox | null,
  depth: number,
  ctx: RenderContext,
  at: RenderAt,
  extra: string[] = [],
): string {
  const ph = firstText(node)
  // A field drawn as a bare text or an empty box: the control takes the layer's place.
  if (node.kind !== 'box' || !ph) {
    const cls = [...nodeClasses(node, parent, ctx).cls, ...(ph ? controlStyle(ph, ctx) : []), ...FOCUS, ...extra]
    return INDENT.repeat(depth) + control(role, cls, ph)
  }
  ctx.replace.set(ph.id, (t, tp, d) => INDENT.repeat(d) + control(role, controlClasses(t as IRText, tp, role, ctx), ph))
  try {
    return at(node, parent, depth, { cls: FOCUS })
  } finally {
    ctx.replace.delete(ph.id)
  }
}

// The placeholder text's color as a utility value (a token name or [#hex]).
const textColor = (t: IRText) => {
  const style = t.spans[0]?.style
  return style?.color ? colorValue(style.color, style.colorName) : undefined
}

// The placeholder's typography, but its color only for the placeholder (typed text uses the default).
function controlStyle(t: IRText, ctx: RenderContext): string[] {
  const color = textColor(t)
  return [
    ...withoutBodyFont(textClasses(t.spans[0].style), ctx).filter((c) => c !== `text-${color}`),
    ...(color ? [`placeholder:text-${color}`] : []),
    'bg-transparent',
    'outline-none',
  ]
}

function controlClasses(t: IRText, parent: IRBox | null, role: FieldRole, ctx: RenderContext): string[] {
  const dir = parent?.layout?.direction
  const size = dir === 'row' ? ['min-w-0', 'flex-1'] : dir === 'col' ? ['w-full'] : placementClasses(t, parent, ctx)
  const extra = role.control === 'textarea' ? [dir === 'row' ? 'self-stretch' : 'flex-1', 'resize-none'] : []
  return [...size, ...controlStyle(t, ctx), ...extra]
}

function control(role: FieldRole, cls: string[], ph: IRText | null): string {
  const placeholder = ph ? ph.spans.map((s) => s.text).join('') : ''
  const a: Attrs = { name: role.name, ...(placeholder ? { placeholder, 'aria-label': placeholder } : { 'aria-label': role.name }) }
  if (role.control === 'textarea') return `<textarea${attrs({ cls }, a)}></textarea>`
  return `<input${attrs({ cls }, { type: role.inputType ?? 'text', ...a })} />`
}
