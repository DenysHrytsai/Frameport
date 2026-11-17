// Dev tool: adds "/shop", "/product" and "/cart" pages (lists, an item, a cart collection, search)
// to the CI sample IR. Usage: node scripts/fixture-shop.ts test/fixtures/sample.ir.json

import { readFileSync, writeFileSync } from 'node:fs'
import type { IRBox, IRDocument, IRImage, IRLayout, IRNode, IRPage, IRText } from '../src/core/ir.ts'
import { parseNotation } from '../src/core/notation.ts'

let n = 0
const id = () => `8:${++n}`
const role = (name: string) => parseNotation(name).role
const row = (gap = 16): IRLayout => ({ direction: 'row', gap, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'center' })
const col = (gap = 16, pad = 0): IRLayout => ({
  direction: 'col',
  gap,
  wrap: false,
  padding: [pad, pad, pad, pad],
  justify: 'start',
  align: 'start',
})

const text = (content: string, name = 'Text', size = 16, color = '#080808'): IRText => ({
  kind: 'text',
  id: id(),
  name,
  x: 0,
  y: 0,
  width: 240,
  height: 24,
  sizing: { h: 'hug', v: 'hug' },
  absolute: false,
  style: {},
  align: 'left',
  role: role(name),
  spans: [
    {
      text: content,
      style: { family: 'Inter', weight: 600, italic: false, size, lineHeight: 'auto', letterSpacing: { unit: '%', value: 0 }, color },
    },
  ],
})
const image = (name: string, asset: string, size = 240): IRImage => ({
  kind: 'image',
  id: id(),
  name,
  x: 0,
  y: 0,
  width: size,
  height: size,
  sizing: { h: 'fixed', v: 'fixed' },
  absolute: false,
  style: { fills: [{ type: 'solid', color: '#e5e5e0' }] },
  asset,
  fit: 'cover',
})
const box = (name: string, children: IRNode[], over: Partial<IRBox> = {}): IRBox => ({
  kind: 'box',
  id: id(),
  name,
  x: 0,
  y: 0,
  width: 240,
  height: 48,
  sizing: { h: 'hug', v: 'hug' },
  absolute: false,
  style: {},
  role: role(name),
  children,
  layout: row(),
  ...over,
})
const button = (name: string, label: string) =>
  box(name, [text(label, 'Label', 16, '#ffffff')], {
    style: { fills: [{ type: 'solid', color: '#080808' }] },
    layout: { ...row(), padding: [12, 20, 12, 20] },
  })

const header = () =>
  box('Header', [text('SAMPLE SHOP', 'Logo', 20), { ...text('CART (0)', 'count:cart'), link: { type: 'page', route: '/cart' } }], {
    role: undefined,
    width: 1440,
    sizing: { h: 'fixed', v: 'hug' },
    style: { fills: [{ type: 'solid', color: '#f0f0ea' }] },
    layout: { ...row(), padding: [24, 80, 24, 80], justify: 'between' },
  })

const card = (name: string, price: string, asset: string) =>
  box(
    `Product card / ${name}`,
    [image('image', asset), text(name, 'name', 18), text(price, 'price'), text('View →', 'Action', 14, '#626262')],
    {
      role: undefined,
      layout: col(8),
      link: { type: 'page', route: '/product' },
    },
  )

const pageOf = (route: string, title: string, children: IRNode[]): IRPage => {
  const root: IRBox = {
    kind: 'box',
    id: id(),
    name: `Sample / Desktop / ${title}`,
    x: 0,
    y: 0,
    width: 1440,
    height: 900,
    sizing: { h: 'fixed', v: 'hug' },
    absolute: false,
    style: { fills: [{ type: 'solid', color: '#ffffff' }] },
    layout: col(32),
    children: [
      header(),
      box('Content', children, {
        role: undefined,
        width: 1440,
        sizing: { h: 'fixed', v: 'hug' },
        layout: { ...col(32), padding: [40, 80, 40, 80] },
      }),
    ],
  }
  return { id: root.id, name: root.name, title, route, breakpoint: 'desktop', root }
}

const shop = pageOf('/shop', 'Shop', [
  text('Shop', 'Heading', 48),
  box('search:products', [text('Search products…', 'Placeholder', 16, '#9a9a9a')], {
    width: 360,
    sizing: { h: 'fixed', v: 'hug' },
    layout: { ...row(), padding: [12, 16, 12, 16] },
    style: { border: { color: '#d7d7d2', width: 1, align: 'inside', dashed: false } },
  }),
  box(
    'list:products',
    [
      card('Blue shirt', '900 грн', 'image:blue'),
      card('Red shirt', '800 грн', 'image:red'),
      card('Black hoodie', '1 450 грн', 'image:black'),
    ],
    {
      role: role('list:products'),
      layout: row(24),
    },
  ),
])

const product = pageOf('/product', 'Product', [
  box(
    'item:product',
    [
      image('image', 'image:blue', 400),
      box(
        'Info',
        [
          text('Blue shirt', 'name', 32),
          text('900 грн', 'price', 24),
          { ...button('button:add:cart', 'Add to cart'), link: { type: 'page', route: '/cart' } },
        ],
        { role: undefined, layout: col(16) },
      ),
    ],
    { layout: row(40) },
  ),
])

const cartRow = box(
  'Cart row',
  [
    image('image', 'image:blue', 64),
    text('Blue shirt', 'name'),
    text('900 грн', 'price'),
    button('button:dec:cart', '−'),
    text('1', 'quantity'),
    button('button:inc:cart', '+'),
    box('button:remove:cart', [text('Remove', 'Label', 14, '#dc2626')], { layout: row() }),
  ],
  { role: undefined, layout: row(24) },
)

const cart = pageOf('/cart', 'Cart', [
  text('Cart', 'Heading', 48),
  box('list:cart', [cartRow], { layout: col(16) }),
  text('Total: 900 грн', 'total:cart', 24),
  box('state:empty:cart', [text('Your cart is empty', 'Text', 18, '#626262')], { layout: col() }),
])

const path = process.argv[2]
const doc = JSON.parse(readFileSync(path, 'utf8')) as IRDocument
doc.pages = doc.pages.filter((p) => !['/shop', '/product', '/cart'].includes(p.route)).concat(shop, product, cart)
writeFileSync(path, `${JSON.stringify(doc, null, 2)}\n`)
console.log('shop pages written to', path)
