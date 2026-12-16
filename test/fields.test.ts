import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateProject } from '../src/core/generate/index.ts'
import type { IRBox, IRDocument, IRNode, IRRole, IRText } from '../src/core/ir.ts'
import { parseNotation } from '../src/core/notation.ts'

let ids = 0
const role = (name: string): IRRole | undefined => parseNotation(name).role

const text = (content: string, name = content, color = '#626262'): IRText => ({
  kind: 'text',
  id: `t${ids++}`,
  name,
  x: 0,
  y: 0,
  width: 200,
  height: 20,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: {},
  align: 'left',
  role: role(name),
  spans: [
    {
      text: content,
      style: { family: 'Inter', weight: 400, italic: false, size: 16, lineHeight: 'auto', letterSpacing: { unit: '%', value: 0 }, color },
    },
  ],
})

const box = (name: string, children: IRNode[], over: Partial<IRBox> = {}): IRBox => ({
  kind: 'box',
  id: `b${ids++}`,
  name,
  x: 0,
  y: 0,
  width: 400,
  height: 56,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  role: role(name),
  children,
  style: { border: { color: '#d7d7d2', width: 1, align: 'inside', dashed: false } },
  layout: { direction: 'row', gap: 12, wrap: false, padding: [16, 16, 16, 16], justify: 'start', align: 'center' },
  ...over,
})

function contact(): IRDocument {
  const form = box(
    'Contact form',
    [
      text("Ім'я", 'Label', '#080808'),
      box('input:firstName', [text("Твоє ім'я", 'Placeholder')]),
      box('input:email [email]', [text('name@example.com', 'Placeholder')]),
      box('textarea:comment', [text('Побажання', 'Placeholder')], { height: 104 }),
      { ...box('Send', [text('Надіслати', 'Label', '#ffffff')]), link: { type: 'page', route: '/thanks' } },
    ],
    { layout: { direction: 'col', gap: 16, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' } },
  )
  const root: IRBox = {
    ...box('Page', [text('Контакти', 'Heading', '#080808'), form]),
    layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
    width: 1440,
    height: 900,
  }
  return { pages: [{ id: 'p', name: 'Contact', title: 'Contact', route: '/', breakpoint: 'desktop', root }], warnings: [] }
}

const all = (files: Record<string, string>) =>
  Object.entries(files)
    .filter(([p]) => p.endsWith('.vue'))
    .map(([, v]) => v)
    .join('\n')

test('fields: real controls with the placeholder, markup only', () => {
  const { files, warnings } = generateProject(contact(), {}, 'site')
  const vue = all(files)

  assert.match(vue, /<input type="text" name="firstName" placeholder="Твоє ім'я" aria-label="Твоє ім'я"/)
  assert.match(vue, /<input type="email" name="email" /)
  assert.match(vue, /<textarea [^>]*name="comment"[^>]*resize-none/)
  // The placeholder grey is used three times without a Figma variable: it gets a name.
  assert.match(vue, /placeholder:text-ink\b/)
  assert.match(files['app/assets/css/main.css'], /--color-ink: #626262;/)
  assert.match(vue, /focus-within:-outline-offset-2/)
  // The button keeps its prototype link; nothing is submitted or bound.
  assert.match(vue, /to="\/thanks"/)
  assert.doesNotMatch(vue, /<form|v-model|@submit/)
  assert.ok(!Object.keys(files).some((f) => /^app\/(types|services|composables)\//.test(f)))
  assert.doesNotMatch(files['nuxt.config.ts'], /runtimeConfig/)
  assert.deepEqual(warnings, [])
})

test('a field drawn in one design only is hidden at the other widths', () => {
  const pageOf = (breakpoint: 'mobile' | 'desktop', width: number, children: IRNode[]) => ({
    id: breakpoint,
    name: breakpoint,
    title: 'Home',
    route: '/',
    breakpoint,
    root: {
      ...box('Page', children),
      layout: {
        direction: 'col' as const,
        gap: 0,
        wrap: false,
        padding: [0, 0, 0, 0] as [number, number, number, number],
        justify: 'start' as const,
        align: 'start' as const,
      },
      width,
      height: 900,
    },
  })
  const doc: IRDocument = {
    pages: [
      pageOf('mobile', 390, [text('News', 'Heading'), box('input:email', [text('Your email', 'Placeholder')]), text('Bare', 'input:bare')]),
      pageOf('desktop', 1440, [text('News', 'Heading')]),
    ],
    warnings: [],
  }
  const vue = all(generateProject(doc, {}, 'site').files)
  assert.match(vue, /<(div|section) class="[^"]*lg:hidden[^"]*">\s*<input type="text" name="email"/)
  assert.match(vue, /<input type="text" name="bare"[^>]*class="[^"]*lg:hidden/)
})
