// Dev tool: adds a "/contact" page with a form (layer notation) to the CI sample IR.
// Usage: node scripts/fixture-contact.ts test/fixtures/sample.ir.json
// Kept as code so the fixture stays readable; re-run after changing the IR shape.

import { readFileSync, writeFileSync } from 'node:fs'
import type { IRBox, IRDocument, IRNode, IRText } from '../src/core/ir.ts'
import { parseNotation } from '../src/core/notation.ts'

let n = 0
const id = () => `9:${++n}`
const role = (name: string) => parseNotation(name).role

const text = (content: string, name = 'Text', color = '#626262', size = 16): IRText => ({
  kind: 'text',
  id: id(),
  name,
  x: 0,
  y: 0,
  width: 360,
  height: 24,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: {},
  align: 'left',
  role: role(name),
  spans: [
    {
      text: content,
      style: { family: 'Inter', weight: 400, italic: false, size, lineHeight: 'auto', letterSpacing: { unit: '%', value: 0 }, color },
    },
  ],
})

const box = (name: string, children: IRNode[], over: Partial<IRBox> = {}): IRBox => ({
  kind: 'box',
  id: id(),
  name,
  x: 0,
  y: 0,
  width: 400,
  height: 56,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  role: role(name),
  children,
  style: { fills: [{ type: 'solid', color: '#ffffff' }], border: { color: '#d7d7d2', width: 1, align: 'inside', dashed: false } },
  layout: { direction: 'row', gap: 12, wrap: false, padding: [16, 16, 16, 16], justify: 'start', align: 'center' },
  ...over,
})

const marker = () =>
  box('Box', [], {
    width: 20,
    height: 20,
    sizing: { h: 'fixed', v: 'fixed' },
    layout: undefined,
    style: { border: { color: '#080808', width: 1, align: 'inside', dashed: false } },
  })

const col: IRBox['layout'] & object = { direction: 'col', gap: 16, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' }

const form = box(
  'form:contact',
  [
    text('Name', 'Label', '#080808'),
    box('input:name [required, min=2]', [text('Your name', 'Placeholder')]),
    text('Email', 'Label', '#080808'),
    box('input:email [required, email]', [text('name@example.com', 'Placeholder')]),
    text('Enter a valid email', 'error:email', '#dc2626', 14),
    box('select:topic [required, options=Order|Delivery|Other]', [text('Choose a topic', 'Placeholder')]),
    box('textarea:message', [text('Your message', 'Placeholder')], { height: 120 }),
    box(
      'radio:reply',
      [
        box('By email', [marker(), text('By email', 'Option', '#080808')], { style: {} }),
        box('By phone', [marker(), text('By phone', 'Option', '#080808')], { style: {} }),
      ],
      { style: {}, layout: { ...col, direction: 'row', gap: 24 } },
    ),
    box('checkbox:agree [required]', [marker(), text('I agree to the terms', 'Consent', '#080808')], { style: {} }),
    {
      ...box('button:submit', [text('Send', 'Label', '#ffffff')], { style: { fills: [{ type: 'solid', color: '#080808' }] } }),
      link: { type: 'page', route: '/about' },
    },
    box('state:error', [text('Something went wrong, try again', 'Text', '#dc2626')], { style: {} }),
  ],
  { width: 480, style: {}, layout: { ...col, padding: [48, 0, 48, 0] } },
)

const root: IRBox = {
  kind: 'box',
  id: '9:0',
  name: 'Sample / Desktop / Contact',
  x: 0,
  y: 0,
  width: 1440,
  height: 1100,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: { fills: [{ type: 'solid', color: '#f8f8f5' }] },
  layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 80, 0, 80], justify: 'start', align: 'start' },
  children: [text('Contact us', 'Heading', '#080808', 48), form],
}

const path = process.argv[2]
const doc = JSON.parse(readFileSync(path, 'utf8')) as IRDocument
doc.pages = doc.pages.filter((p) => p.route !== '/contact')
doc.pages.push({ id: '9:0', name: root.name, title: 'Contact', route: '/contact', breakpoint: 'desktop', root })
writeFileSync(path, `${JSON.stringify(doc, null, 2)}\n`)
console.log('contact page written to', path)
