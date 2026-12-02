import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateProject } from '../src/core/generate/index.ts'
import type { IRBox, IRDocument, IRText } from '../src/core/ir.ts'
import { compileProject } from '../ui/preview/compile.ts'

const text: IRText = {
  kind: 'text',
  id: 't',
  name: 'Title',
  x: 0,
  y: 0,
  width: 200,
  height: 40,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: {},
  align: 'left',
  spans: [
    {
      text: 'Hello',
      style: { family: 'Manrope', weight: 700, italic: false, size: 32, lineHeight: 'auto', letterSpacing: { unit: '%', value: 0 } },
    },
  ],
}

const root: IRBox = {
  kind: 'box',
  id: 'root',
  name: 'Splash',
  x: 0,
  y: 0,
  width: 1440,
  height: 900,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: {},
  children: [text],
  layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  timer: { after: 2000, link: { type: 'page', route: '/home' } },
}

test('preview: the Google Fonts of nuxt.config.ts load, timers run without import.meta', () => {
  const doc: IRDocument = { pages: [{ id: 'p', name: 'Splash', title: 'Splash', route: '/', breakpoint: 'desktop', root }], warnings: [] }
  const payload = compileProject(generateProject(doc, {}, 'site').files)

  assert.deepEqual(payload.fonts, ['https://fonts.googleapis.com/css2?family=Manrope:wght@700&display=swap'])
  const code = Object.values(payload.components)
    .map((c) => c.code)
    .join('\n')
  assert.match(code, /setTimeout/)
  assert.doesNotMatch(code, /import\.meta/)
})
