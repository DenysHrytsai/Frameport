import assert from 'node:assert/strict'
import { test } from 'node:test'
import { align, breakpointFor, mergeClasses, pairPages } from '../src/core/generate/responsive.ts'
import type { IRBox, IRNode, IRPage, IRText } from '../src/core/ir.ts'

let ids = 0
const text = (content: string): IRText => ({
  kind: 'text',
  id: `t${ids++}`,
  name: 'Text',
  x: 0,
  y: 0,
  width: 100,
  height: 20,
  sizing: { h: 'hug', v: 'hug' },
  absolute: false,
  style: {},
  align: 'left',
  spans: [
    {
      text: content,
      style: { family: 'Inter', weight: 400, italic: false, size: 16, lineHeight: 'auto', letterSpacing: { unit: '%', value: 0 } },
    },
  ],
})
const box = (name: string, children: IRNode[]): IRBox => ({
  kind: 'box',
  id: `b${ids++}`,
  name,
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: {},
  children,
})
const page = (route: string, breakpoint: IRPage['breakpoint'], width: number): IRPage => ({
  id: `${route}${breakpoint}`,
  name: route,
  title: route,
  route,
  breakpoint,
  root: { ...box('Root', []), width },
})

test('breakpoint: first standard one past the midpoint of the two widths', () => {
  assert.equal(breakpointFor(440, 1440), 'lg') // mid 940
  assert.equal(breakpointFor(375, 1280), 'lg') // mid 827.5
  assert.equal(breakpointFor(768, 1440), 'xl') // mid 1104
  assert.equal(breakpointFor(360, 768), 'sm') // mid 564
})

test('pages pair by route: narrowest is the base, widest the alt', () => {
  const pairs = pairPages([page('/', 'desktop', 1440), page('/', 'mobile', 440), page('/menu', 'mobile', 440)])
  assert.equal(pairs[0].base.breakpoint, 'mobile')
  assert.equal(pairs[0].alt?.breakpoint, 'desktop')
  assert.equal(pairs[0].bp, 'lg')
  assert.equal(pairs[1].alt, undefined)
})

test('align: sections matched by content, despite different layer names and extra blocks', () => {
  const mobile = [
    box('01 / Header', [text('Shop'), text('Cart (0)')]),
    box('02 / Hero', [text('Wear what you feel')]),
    box('Footer', [text('© 2026')]),
  ]
  const desktop = [
    box('01 / Navigation', [text('Shop'), text('Catalog'), text('Cart (0)')]),
    box('02 / Hero — Music', [text('Wear what you feel')]),
    box('03 / Video', [text('Watch the clip')]), // desktop only
    box('Footer / Brand', [text('© 2026')]),
  ]
  const entries = align(mobile, desktop, {})
  assert.deepEqual(
    entries.map((e) => [e.base?.name ?? null, e.alt?.name ?? null]),
    [
      ['01 / Header', '01 / Navigation'],
      ['02 / Hero', '02 / Hero — Music'],
      [null, '03 / Video'],
      ['Footer', 'Footer / Brand'],
    ],
  )
})

test('mergeClasses: changes go behind the prefix, missing utilities are undone', () => {
  assert.deepEqual(
    mergeClasses(
      ['flex', 'flex-col', 'gap-4', 'px-6', 'items-start', 'text-[32px]'],
      ['flex', 'gap-8', 'px-20', 'py-10', 'items-center', 'text-[88px]'],
      'lg',
    ),
    [
      'flex',
      'flex-col',
      'gap-4',
      'px-6',
      'items-start',
      'text-[32px]',
      'lg:px-20',
      'lg:py-10',
      'lg:gap-8',
      'lg:items-center',
      'lg:text-[88px]',
      'lg:flex-row',
    ],
  )
  // Absolute on mobile, in flow on desktop: position and insets are undone.
  assert.deepEqual(mergeClasses(['absolute', 'left-6', 'top-4', 'w-20'], ['w-32', 'min-w-0'], 'lg'), [
    'absolute',
    'left-6',
    'top-4',
    'w-20',
    'lg:w-32',
    'lg:min-w-0',
    'lg:static',
    'lg:left-auto',
    'lg:top-auto',
  ])
  assert.deepEqual(mergeClasses(['w-full', 'bg-[#fff]'], ['w-full', 'bg-[#fff]'], 'lg'), ['w-full', 'bg-[#fff]'])
})
