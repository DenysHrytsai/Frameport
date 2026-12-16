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
// Line breaks as &#10;: an attribute stays on one line (Vue decodes it back to "\n").
export const escapeAttr = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r\n?|\n/g, '&#10;')

export function attrs(c: Classes, extra: Attrs = {}): string {
  const attr = ([k, v]: [string, string | null]) => (v === null ? k : `${k}="${escapeAttr(v)}"`)
  const all = Object.entries(extra)
  // Vue's usual order (vue/attributes-order): event listeners after the other attributes.
  const list = [
    ...all.filter(([k]) => !k.startsWith('@')).map(attr),
    ...(c.cls.length ? [`class="${c.cls.join(' ')}"`] : []),
    ...all.filter(([k]) => k.startsWith('@')).map(attr),
  ]
  return list.length ? ` ${list.join(' ')}` : ''
}

// Figma line breaks: "\n", "\r" and the Unicode line separator (U+2028).
// biome-ignore lint/complexity/useRegexLiterals: a literal would need U+2028 in the source, which ends the line for JS parsers.
const LINE_BREAK = new RegExp('\\r\\n?|\\n|\\u2028', 'g')

export const textBody = (s: string) => escapeText(s).replace(LINE_BREAK, '<br />')

export const escapeJs = (s: string) =>
  `'${s
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r\n?|\n/g, '\\n')}'`
