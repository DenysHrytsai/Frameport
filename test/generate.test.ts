import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateProject, selectPages } from '../src/generate/index.ts'
import { googleFontUrl } from '../src/generate/project.ts'
import { escapeText } from '../src/generate/vue.ts'
import type { IRBox, IRDocument, IRPage, IRText } from '../src/ir.ts'

const text = (content: string, size: number): IRText => ({
  kind: 'text', id: content, name: content, x: 0, y: 0, width: 200, height: size, sizing: { h: 'fixed', v: 'hug' },
  absolute: false, style: {}, align: 'left',
  spans: [{ text: content, style: { family: 'Manrope', weight: 700, italic: false, size, lineHeight: 'auto', letterSpacing: { unit: '%', value: 0 } } }],
})

const root = (children: IRBox['children']): IRBox => ({
  kind: 'box', id: 'root', name: 'Page', x: 0, y: 0, width: 1440, height: 900, sizing: { h: 'fixed', v: 'hug' },
  absolute: false, style: {}, children,
  layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
})

const page = (route: string, breakpoint: IRPage['breakpoint'], children: IRBox['children'] = []): IRPage => ({
  id: route + breakpoint, name: route, title: route === '/' ? 'Home' : route.slice(1), route, breakpoint, root: root(children),
})

test('one page per route, widest breakpoint wins', () => {
  const pages = selectPages([page('/', 'mobile'), page('/', 'desktop'), page('/menu', 'mobile')])
  assert.deepEqual(pages.map((p) => `${p.route}:${p.breakpoint}`), ['/:desktop', '/menu:mobile'])
})

test('generates a Nuxt project with pages, fonts and headings', () => {
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [text('Big title', 64), text('Body {{ x }} <b>', 16)]), page('/catalog', 'desktop')],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')

  for (const f of ['package.json', 'nuxt.config.ts', 'tsconfig.json', 'app/app.vue', 'app/assets/css/main.css', 'app/pages/index.vue', 'app/pages/catalog.vue']) {
    assert.ok(files[f], `missing ${f}`)
  }
  assert.equal(JSON.parse(files['package.json']).name, 'shop')
  assert.match(files['app/assets/css/main.css'], /--font-manrope: "Manrope", sans-serif;/)
  assert.match(files['nuxt.config.ts'], /family=Manrope:wght@700/)

  const index = files['app/pages/index.vue']
  assert.match(index, /<h1 [^>]*>Big title<\/h1>/)
  assert.match(index, /<p [^>]*>Body &#123;&#123; x &#125;&#125; &lt;b&gt;<\/p>/)
  assert.ok(!files['FRAMEPORT_WARNINGS.md'])
})

test('missing assets become placeholders with a warning', () => {
  const img = { kind: 'image' as const, id: 'i', name: 'Image / Hero', x: 0, y: 0, width: 100, height: 100, sizing: { h: 'fixed' as const, v: 'fixed' as const }, absolute: false, style: {}, asset: 'image:x', fit: 'cover' as const }
  const { files, warnings } = generateProject({ pages: [page('/', 'desktop', [img])], warnings: [] }, {}, 'shop')
  assert.equal(warnings.length, 1)
  assert.ok(files['FRAMEPORT_WARNINGS.md'])
  assert.match(files['app/pages/index.vue'], /bg-\[#d4d4d8\]/)
})

test('prototype links: NuxtLink, back button, external link', () => {
  const nav = { ...text('Catalog', 16), link: { type: 'page' as const, route: '/catalog' } }
  const back = { ...text('Back', 16), id: 'back', link: { type: 'back' as const } }
  const ext = { ...text('Spotify', 16), id: 'ext', link: { type: 'url' as const, url: 'https://open.spotify.com', newTab: true } }
  const index = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), nav, back, ext])], warnings: [] }, {}, 'shop').files['app/pages/index.vue']

  assert.match(index, /<NuxtLink to="\/catalog" class="[^"]*cursor-pointer[^"]*">Catalog<\/NuxtLink>/)
  assert.match(index, /<button type="button" @click="\$router.back\(\)"[^>]*>Back<\/button>/)
  assert.match(index, /<a href="https:\/\/open.spotify.com" target="_blank" rel="noopener noreferrer"[^>]*>Spotify<\/a>/)
})

test('a clickable box with links inside becomes a click handler, inner links stop the click', () => {
  const inner = { ...text('More', 16), link: { type: 'page' as const, route: '/more' } }
  const card: IRBox = { ...root([inner]), id: 'card', name: 'Card', link: { type: 'page', route: '/product' } }
  const index = generateProject({ pages: [page('/', 'desktop', [card])], warnings: [] }, {}, 'shop').files['app/pages/index.vue']

  assert.match(index, /<div role="link" tabindex="0" @click="navigateTo\('\/product'\)" @keydown.enter="navigateTo\('\/product'\)"/)
  assert.match(index, /<NuxtLink to="\/more" @click.stop class=/)
  assert.ok(!/<NuxtLink to="\/product"/.test(index))
})

test('overlays: page opens, overlay closes or swaps, Esc and backdrop close', () => {
  const open = { ...text('Menu', 16), id: 'open', link: { type: 'overlay' as const, overlay: 'Menu' } }
  const close = { ...text('Close', 16), id: 'close', link: { type: 'close' as const } }
  const swap = { ...text('Cart', 16), id: 'swap', link: { type: 'overlay' as const, overlay: 'Cart' } }
  const overlay = (name: string, children: IRBox['children']) => ({
    id: name, name, position: 'top-right' as const, backdrop: '#00000080', closeOnOutside: true,
    root: { ...root(children), id: `${name}-root`, width: 400 },
  })
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [text('Title', 64), open])],
    overlays: [overlay('Menu', [close, swap]), overlay('Cart', [close])],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')
  const index = files['app/pages/index.vue']

  assert.match(index, /const overlay = ref<string \| null>\(null\)/)
  assert.match(index, /<button type="button" @click="overlay = 'Menu'"/)
  // Cart is only reachable from inside Menu, but the page must mount it too.
  assert.match(index, /<OverlaysMenu v-if="overlay === 'Menu'" @close="overlay = null" @open="overlay = \$event" \/>/)
  assert.match(index, /<OverlaysCart v-if="overlay === 'Cart'"/)

  const menu = files['app/components/overlays/Menu.vue']
  assert.match(menu, /<Teleport to="body">/)
  assert.match(menu, /items-start justify-end/) // top-right
  assert.match(menu, /bg-\[#00000080\]" @click="emit\('close'\)"|@click="emit\('close'\)"/)
  assert.match(menu, /@click="\$emit\('close'\)"/)
  assert.match(menu, /@click="\$emit\('open', 'Cart'\)"/)
  assert.match(menu, /e.key === 'Escape'/)
  assert.match(menu, /class="relative w-100 max-w-full max-h-screen overflow-y-auto/)
})

test('variant switch: one v-if branch per state, clicks set the state', () => {
  const toB = { ...text('A', 16), id: 'a', link: { type: 'state' as const, key: 'state1', value: 1 } }
  const toA = { ...text('B', 16), id: 'b', link: { type: 'state' as const, key: 'state1', value: 0 } }
  const sw = {
    kind: 'switch' as const, id: 'sw', name: 'Toggle', key: 'state1', x: 0, y: 0, width: 200, height: 20,
    sizing: { h: 'fixed' as const, v: 'hug' as const }, absolute: false, style: {}, states: [toB, toA],
  }
  const index = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), sw])], warnings: [] }, {}, 'shop').files['app/pages/index.vue']

  assert.match(index, /const state1 = ref\(0\)/)
  assert.match(index, /<template v-if="state1 === 0">\s*<button type="button" @click="state1 = 1"/)
  assert.match(index, /<template v-else-if="state1 === 1">\s*<button type="button" @click="state1 = 0"/)
})

test('scroll to: anchor link and an id on the target', () => {
  const target: IRBox = { ...root([]), id: 'music', name: '05 / Music' }
  const go = { ...text('Listen', 16), id: 'go', link: { type: 'scroll' as const, target: 'music' } }
  const index = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), go, target])], warnings: [] }, {}, 'shop').files['app/pages/index.vue']

  assert.match(index, /<a href="#music" class="[^"]*cursor-pointer[^"]*">Listen<\/a>/)
  assert.match(index, /<div id="music" class=/)
})

test('google font url with italics', () => {
  assert.equal(
    googleFontUrl({ family: 'Open Sans', weights: new Set([700, 400]), italicWeights: new Set([400]) }),
    'https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,400;0,700;1,400&display=swap',
  )
})

test('escapeText', () => {
  assert.equal(escapeText('a & b < {c}'), 'a &amp; b &lt; &#123;c&#125;')
})
