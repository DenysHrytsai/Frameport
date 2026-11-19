// Layer-name notation (see docs/notation.md): "tag:name[:arg] [rules]" -> a role. Pure.

import type { FieldRules, IRRole } from './ir.ts'
import { transliterate } from './slug.ts'

export const TAGS = [
  'form',
  'input',
  'textarea',
  'select',
  'radio',
  'checkbox',
  'error',
  'button',
  'state',
  'list',
  'search',
  'carousel',
  'item',
  'count',
  'total',
  'scroll',
]
const TYPES = ['email', 'tel', 'url', 'password', 'number', 'date', 'file']
const RULES = ['required', 'min', 'max', 'options', ...TYPES]
const BUTTONS = ['submit', 'add', 'remove', 'inc', 'dec', 'prev', 'next']

// Notation has no spaces before the first colon and none right after it,
// so ordinary names like "Step 1: Contacts" or "Note: draft" are left alone.
const PATTERN = /^\s*([A-Za-z]+):([^\s[]+)\s*(?:\[([^\]]*)\])?/

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
  }
  return d[a.length][b.length]
}

function closest(word: string, options: string[]): string | null {
  let best: string | null = null
  let bestD = 3
  for (const o of options) {
    const dd = distance(word, o)
    if (dd < bestD) {
      best = o
      bestD = dd
    }
  }
  return best
}

// "firstName", "FirstName", "first-name", "Ім'я" -> "firstName" / "imia".
export function fieldName(text: string): string {
  // Split camelCase first: transliterate() lowercases everything.
  const words = transliterate(text.replace(/([a-z0-9])([A-Z])/g, '$1 $2'))
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase())
  const name = words.map((w, i) => (i ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join('')
  return /^[0-9]/.test(name) ? `field${name}` : name
}

export interface Parsed {
  role?: IRRole
  problems: string[]
}

export function parseNotation(layerName: string): Parsed {
  const m = PATTERN.exec(layerName)
  if (!m) return { problems: [] }
  const tag = m[1].toLowerCase()
  const parts = m[2].split(':')
  const problems: string[] = []

  if (!TAGS.includes(tag)) {
    const guess = closest(tag, TAGS)
    // Far from every tag: just a name with a colon, not a typo.
    return { problems: guess ? [`"${layerName.trim()}": unknown tag "${tag}", did you mean "${guess}"?`] : [] }
  }

  // scroll:<layer name>: the target is a layer name as written, spaces included ("scroll:How it Works").
  if (tag === 'scroll') {
    const name = layerName.trim()
    return { role: { type: 'scroll', target: name.slice(name.indexOf(':') + 1).trim() }, problems: [] }
  }

  const rules: FieldRules = {}
  for (const raw of (m[3] ?? '')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean)) {
    const eq = raw.indexOf('=')
    const key = (eq < 0 ? raw : raw.slice(0, eq)).trim().toLowerCase()
    const value = eq < 0 ? '' : raw.slice(eq + 1).trim()
    if (!RULES.includes(key)) {
      const guess = closest(key, RULES)
      problems.push(`"${layerName.trim()}": unknown rule "${key}"${guess ? `, did you mean "${guess}"?` : '.'}`)
    } else if (key === 'required') rules.required = true
    else if (TYPES.includes(key)) rules.type = key as FieldRules['type']
    else if (key === 'options')
      rules.options = value
        .split('|')
        .map((o) => o.trim())
        .filter(Boolean)
    else if (Number.isFinite(Number(value)) && value !== '') rules[key as 'min' | 'max'] = Number(value)
    else problems.push(`"${layerName.trim()}": "${key}" needs a number, like ${key}=8.`)
  }

  const name = fieldName(parts[0])
  const arg = parts[1] ? fieldName(parts[1]) : undefined

  switch (tag) {
    case 'form':
      return { role: { type: 'form', name }, problems }
    case 'input':
    case 'textarea':
    case 'select':
    case 'radio':
    case 'checkbox':
      return { role: { type: 'field', control: tag, name, rules }, problems }
    case 'error':
      return { role: { type: 'error', field: name }, problems }
    case 'state':
      if (name === 'success' || name === 'error') return { role: { type: 'state', state: name }, problems }
      if (name === 'empty' && arg) return { role: { type: 'empty', collection: arg }, problems }
      return { problems: [...problems, `"${layerName.trim()}": state must be "success", "error" or "empty:<collection>".`] }
    case 'button': {
      const action = parts[0].toLowerCase()
      if (action === 'submit') return { role: { type: 'submit' }, problems }
      if (!BUTTONS.includes(action)) {
        const guess = closest(action, BUTTONS)
        return { problems: [...problems, `"${layerName.trim()}": unknown button "${action}"${guess ? `, did you mean "${guess}"?` : '.'}`] }
      }
      if (!arg) return { problems: [...problems, `"${layerName.trim()}": "button:${action}" needs a target, like button:${action}:cart.`] }
      return { role: { type: 'action', action: action as Exclude<(typeof BUTTONS)[number], 'submit'>, target: arg } as IRRole, problems }
    }
    default:
      // list, search, carousel, item, count, total
      return { role: { type: tag, name } as IRRole, problems }
  }
}
