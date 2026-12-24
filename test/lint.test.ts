import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeLayer, indexLayers } from '../src/core/inspect.ts'
import type { IRBox, IRDocument, IRNode, IRText } from '../src/core/ir.ts'
import { layerPages, lint, savedWarnings } from '../src/core/lint.ts'
import { parseNotation } from '../src/core/notation.ts'

let ids = 0
const text = (content: string, name = 'Text', color = '#080808'): IRText => ({
  kind: 'text',
  id: `t${ids++}`,
  name,
  x: 0,
  y: 0,
  width: 100,
  height: 20,
  sizing: { h: 'hug', v: 'hug' },
  absolute: false,
  style: {},
  align: 'left',
  role: parseNotation(name).role,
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
  height: 300,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: {},
  role: parseNotation(name).role,
  children,
  layout: { direction: 'col', gap: 8, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  ...over,
})

function doc(): IRDocument {
  const hero = box(
    '02 / Hero',
    [text('A'), text('B'), text('C')].map((t) => ({ ...t, absolute: true })),
    { layout: undefined },
  )
  const frame = box('Frame 12', [text('Hi', 'Text', '#090909')])
  const field = box('input:email [email]', [text('name@example.com', 'Placeholder')])
  const send = { ...box('Send', [text('Send')]), link: { type: 'page' as const, route: '/thanks' } }
  const form = box('Contact form', [field, send])
  const root = box('Shop / Desktop / Home', [hero, frame, form], { width: 1440 })
  return {
    pages: [
      { id: root.id, name: root.name, title: 'Home', route: '/', breakpoint: 'desktop', root },
      { id: 'm', name: 'Shop / Mobile / Menu', title: 'Menu', route: '/menu', breakpoint: 'mobile', root: box('Menu', [text('x')]) },
    ],
    warnings: [{ nodeId: 'z', nodeName: 'imput:email', message: 'unknown tag', category: 'notation' }],
  }
}

test('lint: notation errors first, then layout, pages, naming and near colors', () => {
  const issues = lint(doc())
  const byGroup = (g: string) => issues.filter((i) => i.group === g)
  assert.equal(issues[0].severity, 'error')
  assert.equal(byGroup('Notation')[0].message, 'unknown tag')
  assert.match(byGroup('Layout')[0].message, /layers placed by hand/)
  assert.ok(byGroup('Pages').some((i) => /Only a mobile design/.test(i.message)))
  assert.equal(byGroup('Naming')[0].nodeName, 'Frame 12')
  assert.match(byGroup('Colors')[0].message, /#090909 and #080808 look the same/)
  assert.equal(byGroup('Fonts').length, 0) // Inter is on Google Fonts
})

test('lint: a font that is not on Google Fonts, once per family', () => {
  const d = doc()
  const t = text('Hello')
  const satoshi = (id: string): IRText => ({ ...t, id, spans: [{ ...t.spans[0], style: { ...t.spans[0].style, family: 'Satoshi' } }] })
  ;(d.pages[0].root as IRBox).children.push(satoshi('s1'), satoshi('s2'))
  const fonts = lint(d).filter((i) => i.group === 'Fonts')
  assert.equal(fonts.length, 1)
  assert.match(fonts[0].message, /"Satoshi" is not on Google Fonts/)
})

test('My projects gets errors and warnings with their page, no hints, nothing twice', () => {
  const d = doc()
  const t = text('Hello')
  t.spans[0].style.family = 'Satoshi'
  ;(d.pages[0].root as IRBox).children.push(t)
  const font = lint(d).find((i) => i.group === 'Fonts')!
  const generated = [...d.warnings, { ...font, nodeId: 'other' }, { nodeId: t.id, nodeName: 'Photo', message: 'Asset is missing.' }]
  const saved = savedWarnings(lint(d), generated, layerPages(d))
  assert.deepEqual([...new Set(saved.map((w) => w.group))].sort(), ['Fonts', 'Layout', 'Notation', 'Pages', 'Unsupported'])
  assert.equal(saved.filter((w) => w.group === 'Fonts' || w.group === 'Notation').length, 2)
  assert.deepEqual(saved.at(-1), { group: 'Unsupported', message: 'Asset is missing.', layer: 'Photo', page: 'Home' })
})

test('inspect: what a layer becomes', () => {
  const d = doc()
  const index = indexLayers(d)
  const find = (name: string) => [...index.values()].find((e) => e.node.name === name)!

  assert.deepEqual(describeLayer(find('Shop / Desktop / Home')).code, 'app/pages/index.vue')
  assert.equal(describeLayer(find('02 / Hero')).becomes, 'Section')
  assert.equal(describeLayer(find('input:email [email]')).code, '<input type="email" name="email">')
  assert.equal(describeLayer(find('Send')).code, '<NuxtLink to="/thanks">')
})

test('lint: a page with no twin names its near miss in another width', () => {
  const page = (id: string, name: string, route: string, breakpoint: 'desktop' | 'tablet' | 'mobile') => ({
    id,
    name,
    title: name,
    route,
    breakpoint,
    root: box(name, [text('x')]),
  })
  const issues = lint({
    pages: [
      page('d', 'Blog Single', '/blog-single', 'desktop'),
      page('m', 'Blogs Single', '/blogs-single', 'mobile'),
      // A typo next to a page that has its other widths already
      page('cd', 'Careers Single', '/careers-single', 'desktop'),
      page('cm', 'Careers Single', '/careers-single', 'mobile'),
      page('ct', 'Careers Single-Tap', '/careers-single-tap', 'tablet'),
    ],
    warnings: [],
  })
  assert.match(issues.find((i) => i.nodeId === 'm')!.message, /Same page as "Blog Single" \(desktop\)\?/)
})
