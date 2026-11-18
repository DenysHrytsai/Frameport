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
