// Small helpers for writing Vue template markup. Pure.

import type { Classes } from './tailwind.ts'

// Attribute value null = bare attribute (e.g. "@click.stop", "required").
export type Attrs = Record<string, string | null>

export const INDENT = '  '

// Escapes template text; braces too, so "{{" is never read as interpolation.
export function escapeText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/{/g, '&#123;').replace(/}/g, '&#125;')
}

// Attribute values are never interpolated, so braces stay (directive expressions need them).
export const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function attrs(c: Classes, extra: Attrs = {}): string {
  const list = Object.entries(extra).map(([k, v]) => (v === null ? k : `${k}="${escapeAttr(v)}"`))
  if (c.cls.length) list.push(`class="${c.cls.join(' ')}"`)
  if (c.style) list.push(`style="${escapeAttr(c.style)}"`)
  return list.length ? ` ${list.join(' ')}` : ''
}

// Figma line breaks: "\n" and the Unicode line separator (U+2028).
// biome-ignore lint/complexity/useRegexLiterals: a literal would need U+2028 in the source, which ends the line for JS parsers.
const LINE_BREAK = new RegExp('\\r?\\n|\\u2028', 'g')

export const textBody = (s: string) => escapeText(s).replace(LINE_BREAK, '<br />')

export const escapeJs = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
