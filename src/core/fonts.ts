// Where a font comes from in the generated site.

import { GOOGLE_FONTS } from './google-fonts.ts'
import { slugify } from './slug.ts'

// Installed on (nearly) every computer: used by name, nothing to load.
const SYSTEM_FONTS = new Set([
  'Arial',
  'Courier New',
  'Georgia',
  'Helvetica',
  'Helvetica Neue',
  'Segoe UI',
  'Tahoma',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
])

// google: linked from Google Fonts; system: used as is; files: the project needs the font files.
export function fontSource(family: string): 'google' | 'system' | 'files' {
  if (GOOGLE_FONTS.has(family)) return 'google'
  return SYSTEM_FONTS.has(family) ? 'system' : 'files'
}

// "/fonts/clash-display-500-italic.woff2"
export const fontFile = (family: string, weight: number, italic: boolean) =>
  `/fonts/${slugify(family) || 'font'}-${weight}${italic ? '-italic' : ''}.woff2`

export const fontWarning = (family: string) =>
  `Font "${family}" is not on Google Fonts: put its files into public/fonts/ (see public/fonts/README.md), or the browser shows a fallback font.`

// How many lines a text box of this height shows. ponytail: "auto" line height taken as 1.25 x the
// font size (most fonts draw 1.2–1.3); a font far outside that can be off by a line.
export function linesIn(height: number, size: number, lineHeight: 'auto' | { unit: 'px' | '%'; value: number }): number {
  const line = lineHeight === 'auto' ? size * 1.25 : lineHeight.unit === 'px' ? lineHeight.value : (size * lineHeight.value) / 100
  return Math.max(1, Math.round(height / line))
}
