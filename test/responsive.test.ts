import assert from 'node:assert/strict'
import { test } from 'node:test'
import { align, alignAll, breakpointFor, hiddenClasses, mergeChain, mergeClasses, pairPages } from '../src/core/generate/responsive.ts'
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

test('pages pair by route: designs narrow to wide, tablet from md, desktop from lg', () => {
  const pairs = pairPages([page('/', 'desktop', 1440), page('/', 'mobile', 440), page('/menu', 'mobile', 440)])
  assert.deepEqual(
    pairs[0].designs.map((d) => d.breakpoint),
    ['mobile', 'desktop'],
  )
  assert.deepEqual(pairs[0].bps, ['', 'lg'])
  assert.equal(pairs[1].designs.length, 1)

  const three = pairPages([page('/', 'desktop', 1440), page('/', 'tablet', 768), page('/', 'mobile', 390)])[0]
  assert.deepEqual(
    three.designs.map((d) => d.breakpoint),
    ['mobile', 'tablet', 'desktop'],
  )
  assert.deepEqual(three.bps, ['', 'md', 'lg'])

  // An iPad drawn 1024px wide: the desktop takes over above it, not at lg (1024px).
  const ipad = pairPages([page('/', 'desktop', 1440), page('/', 'tablet', 1024), page('/', 'mobile', 390)])[0]
  assert.deepEqual(ipad.bps, ['', 'md', 'xl'])
})

test('hidden classes: an element is hidden at the widths of the designs it is not in', () => {
  const bps = ['', 'md', 'lg']
  assert.deepEqual(hiddenClasses([true, true, true], bps), [])
  assert.deepEqual(hiddenClasses([true, false, false], bps), ['md:hidden'])
  assert.deepEqual(hiddenClasses([false, true, false], bps), ['max-md:hidden', 'lg:hidden'])
  assert.deepEqual(hiddenClasses([false, false, true], bps), ['max-lg:hidden'])
  assert.deepEqual(hiddenClasses([true, false, true], bps), ['md:max-lg:hidden'])
  // Two designs: the same classes as before tablets.
  assert.deepEqual(hiddenClasses([true, false], ['', 'lg']), ['lg:hidden'])
  assert.deepEqual(hiddenClasses([false, true], ['', 'lg']), ['max-lg:hidden'])
})

test('mergeChain: each design changes only what differs from the previous one', () => {
  assert.deepEqual(
    mergeChain([
      { cls: ['text-[16px]', 'flex-col'], bp: '' },
      { cls: ['text-[24px]', 'flex-col'], bp: 'md' },
      { cls: ['text-[24px]'], bp: 'lg' },
    ]),
    ['text-[16px]', 'flex-col', 'md:text-[24px]', 'lg:flex-row'],
  )
})

test('alignAll: a layer missing from the narrowest design still pairs across the wider ones', () => {
  const t = (s: string) => text(s)
  const [hero, menu, nav] = [t('Hero'), t('Burger menu'), t('Nav links')]
  const rows = alignAll(
    [
      [hero, menu],
      [t('Hero'), t('Burger menu'), t('Nav links')],
      [t('Hero'), nav],
    ],
    {},
  )
  const names = rows.map((r) => r.map((n) => (n?.kind === 'text' ? n.spans[0].text : null)))
  assert.deepEqual(names, [
    ['Hero', 'Hero', 'Hero'],
    ['Burger menu', 'Burger menu', null],
    [null, 'Nav links', 'Nav links'],
  ])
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

test('mergeClasses: named token colors change or reset like values', () => {
  assert.deepEqual(mergeClasses(['bg-primary', 'text-ink'], ['bg-secondary', 'text-paper'], 'lg'), [
    'bg-primary',
    'text-ink',
    'lg:bg-secondary',
    'lg:text-paper',
  ])
  assert.deepEqual(mergeClasses(['bg-primary', 'text-[16px]'], ['text-[24px]'], 'lg'), [
    'bg-primary',
    'text-[16px]',
    'lg:text-[24px]',
    'lg:bg-transparent',
  ])
})

test('align: a gallery captioned in one design only still pairs by its pictures', () => {
  const pic = (asset: string): IRNode =>
    ({ ...box('Photo', []), kind: 'image', asset, fit: 'cover', children: undefined }) as unknown as IRNode
  const mobile = [box('Portfolio', [text('Project name'), pic('a'), pic('b'), pic('c'), pic('d')])]
  const desktop = [box('Frame 56', [pic('a'), pic('b'), pic('c'), pic('d')])]
  assert.equal(align(mobile, desktop, {}).length, 1)
})
