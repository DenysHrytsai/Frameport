import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateProject } from '../src/core/generate/index.ts'
import { listSpec } from '../src/core/generate/lists.ts'
import type { IRBox, IRDocument, IRImage, IRNode, IRPage, IRText } from '../src/core/ir.ts'
import { parseNotation } from '../src/core/notation.ts'

let ids = 0
const role = (name: string) => parseNotation(name).role

const text = (content: string, name = content): IRText => ({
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
      style: {
        family: 'Inter',
        weight: 400,
        italic: false,
        size: 16,
        lineHeight: 'auto',
        letterSpacing: { unit: '%', value: 0 },
        color: '#080808',
      },
    },
  ],
})
const image = (name: string, asset: string): IRImage => ({
  kind: 'image',
  id: `i${ids++}`,
  name,
  x: 0,
  y: 0,
  width: 200,
  height: 200,
  sizing: { h: 'fixed', v: 'fixed' },
  absolute: false,
  style: {},
  asset,
  fit: 'cover',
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
  role: role(name),
  children,
  layout: { direction: 'col', gap: 8, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  ...over,
})
const page = (route: string, children: IRNode[]): IRPage => ({
  id: route,
  name: route,
  title: route === '/' ? 'Home' : route.slice(1),
  route,
  breakpoint: 'desktop',
  root: box('Page', [text('Title', 'Heading'), ...children], { width: 1440, role: undefined }),
})

const assets = { 'image:a': '/images/a.png', 'image:b': '/images/b.png' }
const card = (name: string, price: string, img: string, route: string) =>
  box(
    `Product card / ${name}`,
    [image(`Image / ${name}`, img), text(name, 'Product / Name'), text(price, 'Product / Price'), text('View →', 'Action')],
    {
      link: { type: 'page', route },
      role: undefined,
    },
  )
const catalog = () =>
  box('list:products', [card('Blue', '900 грн', 'image:a', '/blue'), card('Red', '800 грн', 'image:b', '/red')], {
    layout: { direction: 'row', gap: 24, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })

const all = (files: Record<string, string>) =>
  Object.entries(files)
    .filter(([p]) => p.endsWith('.vue'))
    .map(([, v]) => v)
    .join('\n')

test('list spec: fields from layer names, constants stay in the template, images matched by position', () => {
  const spec = listSpec(catalog(), 'products', assets)
  assert.equal(spec.typeName, 'Product')
  assert.equal(spec.getter, 'getProducts')
  // "View →" is the same in every item: template, not data. The image layers are named after
  // their content ("Image / Blue"), so the second item's image is matched by position.
  assert.deepEqual(spec.keys, ['to', 'blue', 'name', 'price'])
  assert.deepEqual(spec.rows, [
    { to: '/blue', blue: '/images/a.png', name: 'Blue', price: '900 грн' },
    { to: '/red', blue: '/images/b.png', name: 'Red', price: '800 грн' },
  ])
})

test('data list: v-for over a service, item fields bound, one template item', () => {
  const { files } = generateProject({ pages: [page('/', [catalog()])], warnings: [] }, assets, 'shop')
  const vue = all(files)

  assert.match(vue, /import \{ getProducts \} from '~\/services\/products'/)
  assert.match(vue, /const \{ data: products \} = await useAsyncData\('products', getProducts, \{ default: \(\) => \[\] \}\)/)
  assert.match(vue, /<NuxtLink v-for="\(item, i\) in products" :key="i" :to="item.to"/)
  assert.match(vue, />\{\{ item.name \}\}</)
  assert.match(vue, /:src="item.blue"/)
  assert.match(vue, />View →</)
  assert.ok(!vue.includes('Red'), 'only the first item is the template')

  assert.equal(
    files['app/types/products.ts'],
    '// One item of the "products" list.\nexport interface Product {\n  to: string\n  blue: string\n  name: string\n  price: string\n}\n',
  )
  assert.deepEqual(JSON.parse(files['mocks/products.json'])[1], { to: '/red', blue: '/images/b.png', name: 'Red', price: '800 грн' })
  assert.match(files['app/services/products.ts'], /import mock from '~~\/mocks\/products.json'/)
  assert.match(files['app/services/products.ts'], /TODO: replace with useApi<Product\[\]>\('\/products'\)/)
})

function shop(): IRDocument {
  const product = box('item:product', [
    image('image', 'image:a'),
    text('Blue', 'name'),
    text('900 грн', 'price'),
    { ...box('button:add:cart', [text('Add to cart', 'Label')], { height: 56 }), link: { type: 'page', route: '/cart' } },
  ])
  const header = box('Header', [text('CART (0)', 'count:cart')], { role: undefined })
  const row = box(
    'Cart row',
    [
      image('image', 'image:a'),
      text('Blue', 'name'),
      text('900 грн', 'price'),
      box('button:dec:cart', [text('−', 'Minus')]),
      text('1', 'quantity'),
      box('button:inc:cart', [text('+', 'Plus')]),
      box('button:remove:cart', [text('Remove', 'Label')]),
    ],
    { role: undefined },
  )
  return {
    pages: [
      page('/', [header, product]),
      page('/cart', [box('list:cart', [row]), text('Total: 900 грн', 'total:cart'), box('state:empty:cart', [text('Your cart is empty')])]),
    ],
    warnings: [],
  }
}

test('collection: add from an item, count, cart rows with quantity, total, empty state', () => {
  const { files, warnings } = generateProject(shop(), assets, 'shop')
  const vue = all(files)

  assert.match(vue, /const cart = useCollection\('cart'\)/)
  assert.match(
    vue,
    /<button type="button" @click.stop="cart.add\(\{ key: 'Blue', image: '\/images\/a.png', name: 'Blue', price: '900 грн' \}\); navigateTo\('\/cart'\)"/,
  )
  assert.match(vue, />CART \(\{\{ cart.count \}\}\)</)

  assert.match(vue, /v-if="cart.items.length"/)
  assert.match(vue, /v-for="\(item, i\) in cart.items" :key="i"/)
  assert.match(vue, />\{\{ item.name \}\}</)
  assert.match(vue, />\{\{ item.quantity \}\}</)
  assert.match(vue, /@click.stop="cart.dec\(item.key\)"/)
  assert.match(vue, /@click.stop="cart.inc\(item.key\)"/)
  assert.match(vue, /@click.stop="cart.remove\(item.key\)"/)
  assert.match(vue, />Total: \{\{ formatAmount\(cart.total\) \}\} грн</)
  assert.match(vue, /v-if="!cart.items.length"/)

  const composable = files['app/composables/useCollection.ts']
  assert.match(composable, /localStorage.setItem/)
  assert.match(composable, /export function formatAmount/)
  assert.ok(!files['mocks/cart.json'], 'a collection list has no mock data')
  assert.deepEqual(warnings, [])
})

test('search filters a list through shared state', () => {
  const search = box('search:products', [text('Search…', 'Placeholder')], {
    layout: { direction: 'row', gap: 0, wrap: false, padding: [8, 8, 8, 8], justify: 'start', align: 'center' },
  })
  const vue = all(generateProject({ pages: [page('/', [search, catalog()])], warnings: [] }, assets, 'shop').files)
  assert.match(vue, /<input type="search" name="products" placeholder="Search…" aria-label="Search…" v-model="productsQuery"/)
  assert.match(vue, /const productsQuery = useState\('search:products', \(\) => ''\)/)
  assert.match(vue, /const productsFiltered = computed/)
  assert.match(vue, /v-for="\(item, i\) in productsFiltered"/)
})

test('carousel and its buttons', () => {
  const slider = box(
    'carousel:reviews',
    [box('Review', [text('Great')], { role: undefined }), box('Review', [text('Nice')], { role: undefined })],
    {
      layout: { direction: 'row', gap: 16, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
    },
  )
  const next = box('button:next:reviews', [text('→', 'Arrow')])
  const vue = all(generateProject({ pages: [page('/', [slider, next])], warnings: [] }, assets, 'shop').files)
  assert.match(vue, /id="carousel-reviews"[^>]*class="[^"]*snap-x snap-mandatory/)
  assert.match(vue, /@click="slide\('reviews', 1\)"/)
  assert.match(vue, /const slide = \(name: string, dir: number\) =>/)
})

test('list and collection mistakes become warnings', () => {
  const doc: IRDocument = {
    pages: [
      page('/', [
        box('button:add:cart', [text('Add')]), // no item around it
        text('0', 'count:wishlist'), // nothing adds to wishlist
        box('search:posts', [text('Search')]), // no list:posts
        box('button:next:gallery', [text('→')]), // no carousel:gallery
      ]),
    ],
    warnings: [],
  }
  const messages = generateProject(doc, assets, 'shop').warnings.map((w) => w.message)
  assert.ok(
    messages.some((m) => /doesn't know which item/.test(m)),
    messages.join('\n'),
  )
  assert.ok(messages.some((m) => /Nothing adds to "wishlist"/.test(m)))
  assert.ok(messages.some((m) => /no list:posts/.test(m)))
  assert.ok(messages.some((m) => /no carousel:gallery/.test(m)))
})
