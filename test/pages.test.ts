import assert from 'node:assert/strict'
import { test } from 'node:test'
import { breakpointOf, planPages } from '../src/core/pages.ts'

test('breakpoint from name segment, else from width', () => {
  assert.equal(breakpointOf('Shop / Mobile / Home', 1440), 'mobile')
  assert.equal(breakpointOf('Shop / Desktop / Home', 375), 'desktop')
  assert.equal(breakpointOf('Home', 375), 'mobile')
  assert.equal(breakpointOf('Home', 800), 'tablet')
  assert.equal(breakpointOf('Home', 1440), 'desktop')
})

const frames = [
  { id: '1', name: 'Shop / Desktop / Landing page', width: 1440 },
  { id: '2', name: 'Shop / Desktop / Catalog', width: 1440 },
  { id: '3', name: 'Shop / Mobile / Landing page', width: 390 },
  { id: '4', name: 'Shop / Mobile / Catalog', width: 390 },
]

test('home comes from the flow starting point, on every breakpoint', () => {
  const { pages, warnings } = planPages(frames, ['1'])
  assert.deepEqual(
    pages.map((p) => [p.route, p.breakpoint]),
    [
      ['/', 'desktop'],
      ['/catalog', 'desktop'],
      ['/', 'mobile'],
      ['/catalog', 'mobile'],
    ],
  )
  assert.equal(warnings.length, 0)
})

test('home falls back to a frame named Home', () => {
  const { pages, warnings } = planPages(
    [
      { id: 'a', name: 'About', width: 1440 },
      { id: 'b', name: 'Home', width: 1440 },
    ],
    [],
  )
  assert.deepEqual(
    pages.map((p) => p.route),
    ['/about', '/'],
  )
  assert.equal(warnings.length, 0)
})

test('home falls back to the first frame, with a warning', () => {
  const { pages, warnings } = planPages(frames, [])
  assert.equal(pages[0].route, '/')
  assert.equal(warnings.length, 1)
})

test('duplicate titles on one breakpoint get a suffix', () => {
  const { pages, warnings } = planPages(
    [
      { id: 'h', name: 'Home', width: 1440 },
      { id: 'a', name: 'Desktop / Catalog', width: 1440 },
      { id: 'b', name: 'Old / Catalog', width: 1440 },
    ],
    ['h'],
  )
  assert.deepEqual(
    pages.map((p) => p.route),
    ['/', '/catalog', '/catalog-2'],
  )
  assert.equal(warnings.length, 1)
})
