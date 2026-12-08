import assert from 'node:assert/strict'
import { test } from 'node:test'
import { breakpointOf, pageTitle, planPages } from '../src/core/pages.ts'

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
  // ("Landing page" is a home page by its name: "Landing".)
  const { pages, warnings } = planPages(
    frames.map((f) => ({ ...f, name: f.name.replace('Landing page', 'About') })),
    [],
  )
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

test('page names without the width they are drawn for pair up', () => {
  assert.equal(pageTitle('Homepage-Desktop · Prototype', 1280), 'Homepage')
  assert.equal(pageTitle('Homepage-Tab', 768), 'Homepage')
  assert.equal(pageTitle('Sign Up · Tablet', 768), 'Sign Up')
  assert.equal(pageTitle('Sign Up Page', 1280), 'Sign Up')
  assert.equal(pageTitle('Home 1440', 1440), 'Home')
  assert.equal(pageTitle('Desktop - Home', 1440), 'Home')
  // Only where the width agrees, and never the whole name.
  assert.equal(pageTitle('Mobile App', 1440), 'Mobile App')
  assert.equal(pageTitle('Web Design', 1440), 'Web Design')
  assert.equal(pageTitle('Page', 1440), 'Page')
  const { pages } = planPages(
    [
      { id: 'd', name: 'Pricing-Desktop', width: 1280 },
      { id: 't', name: 'Pricing-Tab', width: 768 },
      { id: 'm', name: 'Pricing · Mobile', width: 320 },
    ],
    ['d'],
  )
  assert.deepEqual(
    pages.map((p) => [p.route, p.breakpoint, p.title]),
    [
      ['/', 'desktop', 'Pricing'],
      ['/', 'tablet', 'Pricing'],
      ['/', 'mobile', 'Pricing'],
    ],
  )
})

test('frames named only by their width are one home page', () => {
  const { pages, warnings } = planPages(
    [
      { id: '1', name: 'Desktop', width: 1440 },
      { id: '2', name: 'Ipad', width: 1024 },
      { id: '3', name: 'Mobile', width: 390 },
    ],
    [],
  )
  assert.deepEqual(
    pages.map((p) => [p.route, p.breakpoint]),
    [
      ['/', 'desktop'],
      ['/', 'tablet'],
      ['/', 'mobile'],
    ],
  )
  assert.deepEqual(warnings, [])
  assert.equal(pageTitle('Pricing - iPad', 1024), 'Pricing')
})

test('numbered frames: the number is dropped, a home page under the site name is home', () => {
  const { pages, warnings } = planPages(
    [
      { id: 'c', name: '09_Contact', width: 1920 },
      { id: 'p', name: '04_Product-Page', width: 1920 },
      { id: 'h', name: '01_ShopLite-Home', width: 1920 },
    ],
    [],
  )
  assert.deepEqual(
    pages.map((p) => p.route),
    ['/contact', '/product', '/'],
  )
  assert.equal(warnings.length, 0)
  assert.equal(pageTitle('404 Page', 1440), '404')
})
