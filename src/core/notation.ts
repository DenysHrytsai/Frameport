// Layer-name notation (see docs/notation.md): "input:email [email]", "scroll:Features" -> a role. Pure.

import type { InputType, IRRole } from './ir.ts'
import { transliterate } from './slug.ts'

// Only what Figma can't express: typing into a box, and a link to a section from anywhere.
// Everything else (links, menus, variants, hover…) comes from the prototype.
export const TAGS = ['input', 'textarea', 'scroll']
const TYPES: InputType[] = ['email', 'tel', 'url', 'password', 'number', 'date']
// Validation (an older notation): the site's own logic, not the design's, so it's left out quietly.
const VALIDATION = /^(required|optional|(min|max)(length)?(=.*)?|pattern(=.*)?)$/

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

  // [email]: the input type, the only rule a field takes.
  let inputType: InputType | undefined
  for (const rule of (m[3] ?? '')
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean)) {
    if (TYPES.includes(rule as InputType)) inputType = rule as InputType
    else if (!VALIDATION.test(rule)) {
      const guess = closest(rule, TYPES)
      problems.push(`"${layerName.trim()}": unknown input type "${rule}"${guess ? `, did you mean "${guess}"?` : '.'}`)
    }
  }

  const control = tag as 'input' | 'textarea'
  const name = fieldName(m[2])
  const role: IRRole = inputType && control === 'input' ? { type: 'field', control, name, inputType } : { type: 'field', control, name }
  return { role, problems }
}
