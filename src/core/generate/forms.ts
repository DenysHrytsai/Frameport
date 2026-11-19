// Forms from the layer notation (docs/notation.md): the form, its fields, errors, submit and states.
// Each form is backed by a generated composable (data.ts); here we only write markup. Pure.

import { childNodes, type FieldRules, type IRBox, type IRNode, type IRRole, type IRText } from '../ir.ts'
import { pascal } from '../slug.ts'
import { type Attrs, attrs, escapeText, INDENT } from './markup.ts'
import { colorValue, nodeClasses, placementClasses, textClasses } from './tailwind.ts'
import type { RenderAt, RenderContext } from './vue.ts'

export interface FormInfo {
  name: string // "checkout"
  varName: string // the composable's result in the template: "checkout"
  typeName: string // "Checkout"
  composable: string // "useCheckoutForm"
  handler: string // "onSubmitCheckout"
  successRoute?: string // where the submit button's prototype link leads
}

type FieldRole = Extract<IRRole, { type: 'field' }>

// Not taken from the design (a design shows one state); chosen to read well on most palettes.
const ERROR_COLOR = '#dc2626'
const FOCUS_COLOR = '#2563eb'

const CHECK_SVG =
  '<svg viewBox="0 0 16 16" fill="none" stroke="#ffffff" stroke-width="2" aria-hidden="true" class="hidden size-3/4"><path d="M3.5 8.5l3 3 6-7" /></svg>'

export function formInfo(form: IRBox & { role: { type: 'form'; name: string } }): FormInfo {
  const typeName = pascal(form.role.name, 'Form')
  let successRoute: string | undefined
  const walk = (n: IRNode) => {
    if (n.role?.type === 'submit' && n.link?.type === 'page') successRoute = n.link.route
    childNodes(n).forEach(walk)
  }
  walk(form)
  const varName = typeName.charAt(0).toLowerCase() + typeName.slice(1)
  return { name: form.role.name, varName, typeName, composable: `use${typeName}Form`, handler: `onSubmit${typeName}`, successRoute }
}

export function firstText(n: IRNode): IRText | null {
  if (n.kind === 'text') return n
  for (const c of childNodes(n)) {
    const t = firstText(c)
    if (t) return t
  }
  return null
}

// Returns null when the role doesn't apply here (e.g. a field outside any form): render as usual.
export function renderRole(node: IRNode, parent: IRBox | null, depth: number, ctx: RenderContext, at: RenderAt): string | null {
  const role = node.role!
  const form = ctx.form

  if (role.type === 'form') {
    if (node.kind !== 'box') return null
    const info = formInfo(node as IRBox & { role: { type: 'form'; name: string } })
    ctx.forms.set(info.name, info)
    const outer = ctx.form
    ctx.form = info
    try {
      return at(node, parent, depth, { tag: 'form', attrs: { novalidate: null, '@submit.prevent': `${info.handler}($event)` } })
    } finally {
      ctx.form = outer
    }
  }

  if (role.type === 'search') {
    // An input like a form field, bound to the list's shared search query.
    ctx.searches.add(role.name)
    const field: FieldRole = { type: 'field', control: 'input', name: role.name, rules: { type: 'search' } }
    return renderField(node, field, parent, depth, ctx, { bind: `${role.name}Query`, clear: null, invalid: {} }, at)
  }

  if (!form) return null // reported by notationWarnings()

  switch (role.type) {
    case 'submit':
      // Its prototype link is where to go after a successful submit, not a link.
      return at({ ...node, link: undefined }, parent, depth, {
        tag: 'button',
        cls: ['cursor-pointer', 'disabled:cursor-wait', 'disabled:opacity-60'],
        attrs: { type: 'submit', ':disabled': `${form.varName}.status === 'sending'` },
      })
    case 'error':
      return at(node, parent, depth, { attrs: { 'v-if': `${form.varName}.errors.${role.field}` } })
    case 'state':
      return at(node, parent, depth, { attrs: { 'v-if': `${form.varName}.status === '${role.state}'` } })
    case 'field': {
      const errorFlag = `${form.varName}.errors.${role.name}`
      return renderField(
        node,
        role,
        parent,
        depth,
        ctx,
        {
          bind: `${form.varName}.data.${role.name}`,
          clear: `${errorFlag} = false`,
          // Rings are drawn inside the box (negative offset): designs often wrap fields in frames that
          // clip their content, which would cut off an outside ring. They follow border-radius too.
          invalid: { ':class': `{ 'outline-2 -outline-offset-2 outline-[${ERROR_COLOR}]': ${errorFlag} }` },
        },
        at,
      )
    }
    default:
      return null // lists and collections: lists.ts
  }
}

// ---------- fields ----------

// Where a control's value lives and how it shows an error.
interface Model {
  bind: string // v-model target
  clear: string | null // statement that clears the field's error when it changes
  invalid: Attrs // error highlight on the field box
}

function renderField(
  node: IRNode,
  role: FieldRole,
  parent: IRBox | null,
  depth: number,
  ctx: RenderContext,
  model: Model,
  at: RenderAt,
): string | null {
  const { invalid } = model

  if (role.control === 'checkbox') return renderCheckable(node, role, parent, depth, ctx, model, at, null, invalid)
  if (role.control === 'radio') {
    if (node.kind !== 'box') return null
    // Every child is one option; its first text is the value.
    for (const option of node.children) {
      ctx.replace.set(option.id, (o, op, d) => {
        ctx.replace.delete(o.id)
        return renderCheckable(
          o,
          role,
          op,
          d,
          ctx,
          model,
          at,
          firstText(o)
            ?.spans.map((s) => s.text)
            .join('') ?? o.name,
          {},
        )
      })
    }
    try {
      return at(node, parent, depth, { attrs: { role: 'radiogroup', ...invalid } })
    } finally {
      node.children.forEach((o) => ctx.replace.delete(o.id))
    }
  }

  // input / textarea / select: the box keeps its look; its placeholder text becomes the control.
  const ph = firstText(node)
  const focus = ['focus-within:outline-2', 'focus-within:-outline-offset-2', `focus-within:outline-[${FOCUS_COLOR}]`]
  if (node.kind !== 'box' || !ph) {
    const c = nodeClasses(node, parent, ctx)
    const style = ph ? controlStyle(ph) : []
    return INDENT.repeat(depth) + control(role, model, [...c.cls, ...style, ...focus], ph, depth)
  }
  ctx.replace.set(ph.id, (t, tp, d) => INDENT.repeat(d) + control(role, model, controlClasses(t as IRText, tp, role, ctx), ph, d))
  try {
    return at(node, parent, depth, { cls: focus, attrs: invalid })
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
function controlStyle(t: IRText): string[] {
  const color = textColor(t)
  return [
    ...textClasses(t.spans[0].style).filter((c) => c !== `text-${color}`),
    ...(color ? [`placeholder:text-${color}`] : []),
    'bg-transparent',
    'outline-none',
  ]
}

function controlClasses(t: IRText, parent: IRBox | null, role: FieldRole, ctx: RenderContext): string[] {
  const dir = parent?.layout?.direction
  const size = dir === 'row' ? ['min-w-0', 'flex-1'] : dir === 'col' ? ['w-full'] : placementClasses(t, parent, ctx)
  const extra =
    role.control === 'textarea'
      ? [dir === 'row' ? 'self-stretch' : 'flex-1', 'resize-none']
      : role.control === 'select'
        ? ['appearance-none', 'cursor-pointer', ...(role.rules.required && textColor(t) ? [`invalid:text-${textColor(t)}`] : [])]
        : []
  return [...size, ...controlStyle(t), ...extra]
}

// Native validation attributes from the notation rules.
function ruleAttrs(rules: FieldRules, numeric: boolean): Attrs {
  const a: Attrs = {}
  if (rules.required) a.required = null
  if (rules.min !== undefined) a[numeric ? 'min' : 'minlength'] = String(rules.min)
  if (rules.max !== undefined) a[numeric ? 'max' : 'maxlength'] = String(rules.max)
  return a
}

// A handler attribute only when there is something to run.
const on = (event: string, code: string | null): Attrs => (code ? { [event]: code } : {})

function control(role: FieldRole, m: Model, cls: string[], ph: IRText | null, depth: number): string {
  const { bind, clear } = m
  const placeholder = ph ? ph.spans.map((s) => s.text).join('') : ''
  const type = role.rules.type
  const numeric = type === 'number' || type === 'date'
  const a: Attrs = { name: role.name, ...ruleAttrs(role.rules, numeric) }

  if (role.control === 'select') {
    const pad = INDENT.repeat(depth)
    const options = (role.rules.options ?? []).map((o) => `${pad}${INDENT}<option>${escapeText(o)}</option>`)
    return [
      `<select${attrs({ cls }, { ...a, 'v-model': bind, ...on('@change', clear), 'aria-label': placeholder || role.name })}>`,
      `${pad}${INDENT}<option value="" disabled>${escapeText(placeholder)}</option>`,
      ...options,
      `${pad}</select>`,
    ].join('\n')
  }

  const text: Attrs = placeholder ? { placeholder, 'aria-label': placeholder } : { 'aria-label': role.name }
  if (role.control === 'textarea')
    return `<textarea${attrs({ cls }, { ...a, ...text, 'v-model': bind, ...on('@input', clear) })}></textarea>`

  const model: Attrs =
    type === 'file'
      ? { '@change': `${bind} = ($event.target as HTMLInputElement).files?.[0] ?? null${clear ? `; ${clear}` : ''}` }
      : { [type === 'number' ? 'v-model.number' : 'v-model']: bind, ...on('@input', clear) }
  return `<input${attrs({ cls }, { type: type ?? 'text', ...a, ...text, ...model })} />`
}

// ---------- checkbox / radio ----------

// A row with a box (the marker) and a text: the row becomes a <label>, the marker a styled
// stand-in for a visually hidden native input. Checked = marker filled with its border color.
function renderCheckable(
  node: IRNode,
  role: FieldRole,
  parent: IRBox | null,
  depth: number,
  ctx: RenderContext,
  m: Model,
  at: RenderAt,
  radioValue: string | null,
  invalid: Attrs,
): string {
  const { bind, clear } = m
  const isRadio = radioValue !== null
  const input = `<input${attrs(
    { cls: ['peer', 'sr-only'] },
    {
      type: isRadio ? 'radio' : 'checkbox',
      name: role.name,
      ...(isRadio ? { value: radioValue } : {}),
      ...(role.rules.required ? { required: null } : {}),
      'v-model': bind,
      ...on('@change', clear),
    },
  )} />`

  const marker = node.kind === 'box' ? node.children.find((c) => c.kind !== 'text') : undefined
  if (!marker) {
    // Nothing to restyle: a visible native control, plus an outline on the row when selected.
    const native = input.replace('class="peer sr-only"', 'class="peer accent-current"')
    return at(node, parent, depth, { tag: 'label', prepend: native, cls: ['cursor-pointer'], attrs: invalid })
  }

  ctx.replace.set(marker.id, (m, mp, d) => {
    const pad = INDENT.repeat(d)
    const fill = m.style.border?.color ?? '#000000'
    const mc = nodeClasses(m, mp, ctx).cls.filter((c) => !c.startsWith('object-'))
    // shrink-0: a long label next to it must not squeeze the box.
    const cls = [
      ...mc.filter((c) => c !== 'min-w-0'),
      'shrink-0',
      'flex',
      'items-center',
      'justify-center',
      `peer-checked:bg-[${fill}]`,
      'peer-checked:*:block',
      'peer-focus-visible:outline-2',
      'peer-focus-visible:-outline-offset-2',
      `peer-focus-visible:outline-[${FOCUS_COLOR}]`,
    ]
    const inner = isRadio ? '<span class="hidden size-1/2 rounded-full bg-[#ffffff]"></span>' : CHECK_SVG
    return [`${pad}${input}`, `${pad}<span${attrs({ cls }, invalid)}>`, `${pad}${INDENT}${inner}`, `${pad}</span>`].join('\n')
  })
  try {
    return at(node, parent, depth, { tag: 'label', cls: ['cursor-pointer'] })
  } finally {
    ctx.replace.delete(marker.id)
  }
}
