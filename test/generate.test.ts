import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateProject, parseComponentMap, stackPage, unwrapBody } from '../src/core/generate/index.ts'
import { googleFontUrl } from '../src/core/generate/project.ts'
import { escapeText } from '../src/core/generate/vue.ts'
import type { IRBox, IRDocument, IRNode, IRPage, IRText } from '../src/core/ir.ts'

const text = (content: string, size: number): IRText => ({
  kind: 'text',
  id: content,
  name: content,
  x: 0,
  y: 0,
  width: 200,
  height: size,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: {},
  align: 'left',
  spans: [
    {
      text: content,
      style: { family: 'Manrope', weight: 700, italic: false, size, lineHeight: 'auto', letterSpacing: { unit: '%', value: 0 } },
    },
  ],
})

const root = (children: IRBox['children']): IRBox => ({
  kind: 'box',
  id: 'root',
  name: 'Page',
  x: 0,
  y: 0,
  width: 1440,
  height: 900,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: {},
  children,
  layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
})

const page = (route: string, breakpoint: IRPage['breakpoint'], children: IRBox['children'] = []): IRPage => ({
  id: route + breakpoint,
  name: route,
  title: route === '/' ? 'Home' : route.slice(1),
  route,
  breakpoint,
  root: root(children),
})

test('responsive page: one element for matching layers, lg: classes, single-width layers hidden elsewhere', () => {
  const mobile = page('/', 'mobile', [text('Big title', 32), text('Only on phones', 16)])
  mobile.root.width = 390
  const desktop = page('/', 'desktop', [text('Big title', 88), text('Only on desktop', 16)])
  const { files } = generateProject({ pages: [mobile, desktop, page('/menu', 'mobile')], warnings: [] }, {}, 'shop')
  const index = files['app/pages/index.vue']

  assert.match(index, /<h1 class="[^"]*text-\[32px\][^"]*lg:text-\[88px\][^"]*">Big title<\/h1>/)
  assert.equal(index.match(/Big title/g)?.length, 1, 'matching text rendered once')
  assert.match(index, /<p class="[^"]*lg:hidden[^"]*">Only on phones<\/p>/)
  assert.match(index, /<p class="[^"]*max-lg:hidden[^"]*">Only on desktop<\/p>/)
  assert.ok(files['app/pages/menu.vue'], 'a mobile-only page stays a page')
})

test('three designs: tablet classes behind md:, desktop behind lg:, each layer hidden where it is not drawn', () => {
  const mobile = page('/', 'mobile', [text('Big title', 32), text('Burger', 16)])
  mobile.root.width = 390
  const tablet = page('/', 'tablet', [text('Big title', 48), text('Burger', 16), text('Tablet note', 16)])
  tablet.root.width = 768
  const desktop = page('/', 'desktop', [text('Big title', 88), text('Tablet note', 16), text('Nav', 16)])
  const { files } = generateProject({ pages: [desktop, mobile, tablet], warnings: [] }, {}, 'shop')
  const index = files['app/pages/index.vue']

  assert.match(index, /<h1 class="[^"]*text-\[32px\][^"]*md:text-\[48px\][^"]*lg:text-\[88px\][^"]*">Big title<\/h1>/)
  assert.equal(index.split('<template>')[1].match(/Big title/g)?.length, 1, 'matching text rendered once')
  assert.match(index, /<p class="[^"]*lg:hidden[^"]*">Burger<\/p>/)
  assert.match(index, /<p class="[^"]*max-md:hidden[^"]*">Tablet note<\/p>/)
  assert.match(index, /<p class="[^"]*max-lg:hidden[^"]*">Nav<\/p>/)
})

test('generates a Nuxt project with pages, fonts and headings', () => {
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [text('Big title', 64), text('Body {{ x }} <b>', 16)]), page('/catalog', 'desktop')],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')

  for (const f of [
    'package.json',
    'nuxt.config.ts',
    'tsconfig.json',
    'app/app.vue',
    'app/assets/css/main.css',
    'app/pages/index.vue',
    'app/pages/catalog.vue',
    'eslint.config.mjs',
    '.prettierrc.json',
  ]) {
    assert.ok(files[f], `missing ${f}`)
  }
  assert.equal(JSON.parse(files['package.json']).name, 'shop')
  // The developer's tools: npm run lint / typecheck / format (CI runs the first two on a generated project).
  assert.deepEqual(Object.keys(JSON.parse(files['package.json']).scripts).slice(-3), ['lint', 'format', 'typecheck'])
  assert.match(files['app/assets/css/main.css'], /--font-manrope: "Manrope", sans-serif;/)
  assert.match(
    files['nuxt.config.ts'],
    /modules: \[[^\]]*'@nuxt\/fonts'\],[\s\S]*\{ name: 'Manrope', provider: 'google', weights: \[700\], styles: \['normal'\], subsets: \['latin'\] \}/,
  )
  assert.ok(!files['nuxt.config.ts'].includes('fonts.googleapis.com'), 'no stylesheet from Google')
  assert.match(files['package.json'], /"@nuxt\/fonts"/)

  const index = files['app/pages/index.vue']
  assert.match(index, /<h1 [^>]*>Big title<\/h1>/)
  assert.match(index, /<p [^>]*>Body &#123;&#123; x &#125;&#125; &lt;b&gt;<\/p>/)
  assert.ok(!files['FRAMEPORT_WARNINGS.md'])
})

test('a page comes in the way the prototype brings it: slide from a side or fade', () => {
  const slide = {
    ...page('/about', 'desktop'),
    transition: { kind: 'move' as const, from: 'right' as const, duration: 300, easing: 'ease-out' },
  }
  const fade = { ...page('/contact', 'desktop'), transition: { kind: 'fade' as const, duration: 200, easing: 'ease-in-out' } }
  const { files } = generateProject({ pages: [page('/', 'desktop'), slide, fade], warnings: [] }, {}, 'shop')
  assert.match(
    files['app/pages/about.vue'],
    /definePageMeta\(\{ pageTransition: \{ mode: 'default', duration: 300, enterActiveClass: 'fixed! inset-0 z-50 overflow-hidden! transition-transform duration-300 ease-out', enterFromClass: 'translate-x-full' \} \}\)/,
  )
  assert.match(
    files['app/pages/contact.vue'],
    /enterActiveClass: 'fixed! inset-0 z-50 overflow-hidden! transition-opacity duration-200 ease-in-out', enterFromClass: 'opacity-0'/,
  )
  assert.ok(!files['app/pages/index.vue'].includes('pageTransition'), 'no transition in the prototype: none on the site')
  assert.match(files['nuxt.config.ts'], /pageTransition: \{ name: 'page', mode: 'out-in' \}/)
})

test('lighthouse basics: page language, compressed files, a description, no skipped heading level', () => {
  const long = `Футболки з принтами пісень ${'і '.repeat(90)}кінець`
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [text('Музика. Речі.', 64), text('Каталог', 30), text('Нові пісні', 40), text(long, 16)])],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')
  assert.match(files['nuxt.config.ts'], /compressPublicAssets: true/)
  assert.match(files['nuxt.config.ts'], /htmlAttrs: \{ lang: 'uk' \}/)

  const index = files['app/pages/index.vue']
  const about = /name: 'description', content: "([^"]*)"/.exec(index)?.[1] ?? ''
  assert.ok(about.startsWith('Футболки з принтами') && about.endsWith('…') && about.length <= 161, about)
  // 30px right after the h1 would be an h3 by size (a 40px heading is the h2): it can't skip a level.
  assert.match(index, /<h2 [^>]*>Каталог<\/h2>/)
  assert.match(index, /<h2 [^>]*>Нові пісні<\/h2>/)
})

test('missing assets become placeholders with a warning', () => {
  const img = {
    kind: 'image' as const,
    id: 'i',
    name: 'Image / Hero',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    sizing: { h: 'fixed' as const, v: 'fixed' as const },
    absolute: false,
    style: {},
    asset: 'image:x',
    fit: 'cover' as const,
  }
  const { files, warnings } = generateProject({ pages: [page('/', 'desktop', [img])], warnings: [] }, {}, 'shop')
  assert.equal(warnings.length, 1)
  assert.ok(files['FRAMEPORT_WARNINGS.md'])
  assert.match(files['app/pages/index.vue'], /bg-\[#d4d4d8\]/)
})

test('instances of the team components become theirs: placed as drawn, the text inside', () => {
  assert.deepEqual(parseComponentMap('Button = UButton\n\nCard=my-card\nbad = <x>'), { Button: 'UButton', Card: 'my-card' })
  const label = { ...text('Buy now', 16), id: 'l' }
  const button: IRBox = {
    ...root([label]),
    id: 'b',
    name: 'Button',
    component: 'Button',
    width: 160,
    height: 48,
    style: { fills: [{ type: 'solid', color: '#7d5ba6' }] },
  }
  const icon: IRBox = { ...root([]), id: 'i', name: 'Icon', component: 'Icon', width: 24, height: 24 }
  const { files } = generateProject({ pages: [page('/', 'desktop', [button, icon])], warnings: [] }, {}, 'shop', {
    Button: 'UButton',
    Icon: 'AppIcon',
  })
  const index = files['app/pages/index.vue']
  assert.match(index, /<UButton( class="[^"]*")?>Buy now<\/UButton>/)
  assert.match(index, /<AppIcon( class="[^"]*")? \/>/)
  assert.ok(!index.includes('#7d5ba6'), 'the team component brings its own look')
})

test('a video fill plays muted in a loop, its drawn frame as the poster', () => {
  const video = {
    kind: 'image' as const,
    id: 'v',
    name: 'Hero video',
    x: 0,
    y: 0,
    width: 640,
    height: 360,
    sizing: { h: 'fixed' as const, v: 'fixed' as const },
    absolute: false,
    style: {},
    asset: 'node:v',
    fit: 'cover' as const,
    video: '/videos/hero-video.mp4',
  }
  const { files } = generateProject(
    { pages: [page('/', 'desktop', [video])], warnings: [] },
    { 'node:v': '/images/hero-video.png' },
    'shop',
  )
  assert.match(
    files['app/pages/index.vue'],
    /<video :src="'\/videos\/hero-video.mp4'" poster="\/images\/hero-video.png" autoplay muted loop playsinline class="[^"]*object-cover/,
  )
})

test('photos: NuxtImg in WebP, sized from the designs, lazy below the first screen', () => {
  const photo = (id: string, y: number, width: number) => ({
    kind: 'image' as const,
    id,
    name: id,
    x: 0,
    y,
    width,
    height: 100,
    sizing: { h: 'fixed' as const, v: 'fixed' as const },
    absolute: true,
    style: {},
    asset: `image:${id}`,
    fit: 'cover' as const,
  })
  const mobile = page('/', 'mobile', [photo('Hero', 0, 390), photo('Below', 1200, 390)])
  mobile.root.width = 390
  const desktop = page('/', 'desktop', [photo('Hero', 0, 520), photo('Below', 1200, 520)])
  const assets = { 'image:Hero': '/images/hero.png', 'image:Below': '/images/below.png' }
  const { files } = generateProject({ pages: [mobile, desktop], warnings: [] }, assets, 'shop')
  const index = files['app/pages/index.vue']

  assert.match(index, /<NuxtImg src="\/images\/hero.png" alt="Hero" format="webp" sizes="390px lg:520px" class=/)
  assert.match(index, /<NuxtImg src="\/images\/below.png" alt="Below" format="webp" sizes="390px lg:520px" loading="lazy" class=/)
  assert.match(files['nuxt.config.ts'], /modules: \['@nuxt\/eslint', '@nuxt\/image'\]/)
  assert.ok(JSON.parse(files['package.json']).dependencies['@nuxt/image'])
})

test('icon links named "Icon" are labelled by where they go', () => {
  const icon = (id: string, name: string, link: IRDocument['pages'][number]['root']['link']) => ({
    kind: 'svg' as const,
    id,
    name,
    x: 0,
    y: 0,
    width: 24,
    height: 24,
    sizing: { h: 'fixed' as const, v: 'fixed' as const },
    absolute: false,
    style: {},
    asset: `svg:${id}`,
    link,
  })
  const doc: IRDocument = {
    pages: [
      page('/', 'desktop', [
        icon('a', 'Header / Icon', { type: 'page', route: '/cart-empty' }),
        icon('b', 'Vector 3', { type: 'url', url: 'https://www.youtube.com/watch?v=1', newTab: true }),
        icon('c', 'Basket', { type: 'page', route: '/cart-empty' }),
      ]),
      page('/cart-empty', 'desktop'),
    ],
    warnings: [],
  }
  const assets = { 'svg:a': '/icons/a.svg', 'svg:b': '/icons/b.svg', 'svg:c': '/icons/c.svg' }
  const index = generateProject(doc, assets, 'shop').files['app/pages/index.vue']
  assert.match(index, /aria-label="Cart empty"/)
  assert.match(index, /aria-label="youtube.com"/)
  assert.match(index, /aria-label="Basket"/)

  // A picture next to the link's own text says nothing more: alt="", not "Basket КОШИК (0)".
  const basket = { ...icon('d', 'Basket', undefined), kind: 'image' as const, asset: 'image:d', fit: 'cover' as const }
  const cart = { ...root([basket, text('КОШИК (0)', 18)]), id: 'cart', link: { type: 'page' as const, route: '/cart-empty' } }
  const doc2: IRDocument = { pages: [page('/', 'desktop', [cart]), page('/cart-empty', 'desktop')], warnings: [] }
  const all = Object.values(generateProject(doc2, { 'image:d': '/images/d.png' }, 'shop').files).join('\n')
  assert.match(all, /<NuxtImg src="\/images\/d\.png" alt=""/)
})

test('prototype links: NuxtLink, back button, external link', () => {
  const nav = { ...text('Catalog', 16), link: { type: 'page' as const, route: '/catalog' } }
  const back = { ...text('Back', 16), id: 'back', link: { type: 'back' as const } }
  const ext = { ...text('Spotify', 16), id: 'ext', link: { type: 'url' as const, url: 'https://open.spotify.com', newTab: true } }
  const index = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), nav, back, ext])], warnings: [] }, {}, 'shop').files[
    'app/pages/index.vue'
  ]

  assert.match(index, /<NuxtLink to="\/catalog" class="[^"]*cursor-pointer[^"]*">Catalog<\/NuxtLink>/)
  assert.match(index, /<button type="button"(?: class="[^"]*")? @click="\$router.back\(\)"[^>]*>Back<\/button>/)
  assert.match(index, /<a href="https:\/\/open.spotify.com" target="_blank" rel="noopener noreferrer"[^>]*>Spotify<\/a>/)
})

test('a clickable box with links inside becomes a click handler, inner links stop the click', () => {
  const inner = { ...text('More', 16), link: { type: 'page' as const, route: '/more' } }
  const card: IRBox = { ...root([inner]), id: 'card', name: 'Card', link: { type: 'page', route: '/product' } }
  const { files } = generateProject({ pages: [page('/', 'desktop', [card])], warnings: [] }, {}, 'shop')
  // A top-level block with content is a section component.
  const section = files['app/components/sections/HomeCard.vue']
  assert.match(files['app/pages/index.vue'], /<SectionsHomeCard \/>/)

  assert.match(
    section,
    /<div role="link" tabindex="0"(?: class="[^"]*")? @click="navigateTo\('\/product'\)" @keydown.enter="navigateTo\('\/product'\)"/,
  )
  assert.match(section, /<NuxtLink to="\/more" class="[^"]*" @click.stop/)
  assert.ok(!/<NuxtLink to="\/product"/.test(section))
})

test('overlays: page opens, overlay closes or swaps, Esc and backdrop close', () => {
  const open = { ...text('Menu', 16), id: 'open', link: { type: 'overlay' as const, overlay: 'Menu' } }
  const close = { ...text('Close', 16), id: 'close', link: { type: 'close' as const } }
  const swap = { ...text('Cart', 16), id: 'swap', link: { type: 'overlay' as const, overlay: 'Cart' } }
  const overlay = (name: string, children: IRBox['children']) => ({
    id: name,
    name,
    position: 'top-right' as const,
    backdrop: '#00000080',
    closeOnOutside: true,
    root: { ...root(children), id: `${name}-root`, width: 400 },
  })
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [text('Title', 64), open])],
    overlays: [overlay('Menu', [close, swap]), overlay('Cart', [close])],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')
  const index = files['app/pages/index.vue']

  // Shared state: any page, section or overlay can open and close overlays.
  assert.match(index, /const overlay = useState<string \| null>\('overlay', \(\) => null\)/)
  assert.match(index, /<button type="button"(?: class="[^"]*")? @click="overlay = 'Menu'"/)

  // Every overlay is mounted once, in app.vue, and closes on navigation.
  const app = files['app/app.vue']
  assert.match(app, /<OverlaysMenu v-if="overlay === 'Menu'" \/>/)
  assert.match(app, /<OverlaysCart v-if="overlay === 'Cart'" \/>/)
  assert.match(app, /watch\(\(\) => route.fullPath/)

  const menu = files['app/components/overlays/Menu.vue']
  assert.match(menu, /<Teleport to="body">/)
  assert.match(menu, /items-start justify-end/) // top-right
  assert.match(menu, /aria-hidden="true" class="absolute inset-0 bg-\[#00000080\]" @click="close\(\)"/)
  assert.match(menu, /@click="overlay = null"/)
  assert.match(menu, /@click="overlay = 'Cart'"/)
  assert.match(menu, /e.key === 'Escape'/)
  assert.match(menu, /class="relative w-100 max-w-full max-h-screen overflow-y-auto/)
})

test('a shared footer drawn hand-placed in the narrow designs goes into the layout in flow', () => {
  const footer = (id: string): IRBox => ({ ...root([text('© 2026', 14), text('Contacts', 14)]), id, name: 'Footer', height: 200 })
  const wide = (route: string) => page(route, 'desktop', [{ ...text(route, 64), id: `${route}w` }, footer(`${route}f`)])
  // The phone designs keep their layers where they were drawn: the footer stays absolute there.
  const narrow = (route: string) => {
    const p = page(route, 'mobile', [])
    const free = { ...text(route, 32), id: `${route}m`, x: 20, y: 100, absolute: true }
    const f = { ...footer(`${route}mf`), x: 0, y: 600, width: 375, absolute: true }
    p.root = { ...p.root, width: 375, height: 800, layout: undefined, children: [free, f] }
    return p
  }
  const pages = ['/', '/shop'].flatMap((r) => [wide(r), narrow(r)])
  for (const p of pages) if (p.root.layout) p.root.layout = { ...p.root.layout, gap: 100 }
  const { files } = generateProject({ pages, warnings: [] }, {}, 'shop')
  const layout = files['app/layouts/default.vue']
  assert.ok(layout, Object.keys(files).join(' '))
  assert.ok(!/<footer[^>]*\babsolute\b/.test(layout), layout)
  // The gap above the footer stays on the page.
  assert.match(files['app/pages/index.vue'], /class="[^"]*\bpb-25\b/, files['app/pages/index.vue'])
  // The phone page ends where its footer began (600px), not at the frame's 800px.
  assert.match(files['app/pages/index.vue'], /class="[^"]*\bh-150\b/, files['app/pages/index.vue'])
})

test('shared header and footer move into the layout; other pages opt out', () => {
  const header = (): IRBox => ({
    ...root([text('Logo', 20), { ...text('Shop', 16), link: { type: 'page', route: '/shop' } }]),
    id: Math.random().toString(),
    name: 'Header',
    height: 80,
  })
  const footer = (): IRBox => ({
    ...root([text('© 2026', 14), text('Contacts', 14)]),
    id: Math.random().toString(),
    name: 'Footer',
    height: 200,
  })
  const doc: IRDocument = {
    pages: [
      page('/', 'desktop', [header(), text('Welcome', 64), footer()]),
      page('/shop', 'desktop', [header(), text('Shop', 64), footer()]),
      page('/checkout', 'desktop', [text('Checkout', 64)]),
    ],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')
  const layout = files['app/layouts/default.vue']

  assert.match(layout, /<header [^>]*>[\s\S]*<main class="flex flex-1 flex-col">\s*<slot \/>\s*<\/main>[\s\S]*<footer /)
  assert.ok(!files['app/pages/index.vue'].includes('Logo'))
  assert.match(files['app/pages/index.vue'], /class="relative w-full grow/)
  assert.match(files['app/pages/checkout.vue'], /definePageMeta\(\{ layout: false \}\)/)
})

test('a header that differs by an "active" mark joins the layout, the mark shown on its pages only', () => {
  const header = (active: boolean): IRBox => {
    const id = Math.random().toString()
    const mark: IRBox = { ...root([]), id: `${id}u`, name: 'Active', y: 50, width: 40, height: 2, absolute: true, layout: undefined }
    return { ...root([{ ...text('Catalog', 16), id: `${id}c` }, ...(active ? [mark] : [])]), id, name: 'Navigation', height: 64 }
  }
  // Narrow designs: a burger bar with nothing to pair it with on the wide side.
  const burger = (): IRBox => ({
    ...root([{ ...text('Menu', 16), id: Math.random().toString() }]),
    id: Math.random().toString(),
    name: 'Bar',
    height: 56,
    width: 390,
  })
  const doc: IRDocument = {
    pages: [
      page('/', 'desktop', [header(false), text('Welcome', 64)]),
      page('/', 'mobile', [burger(), text('Welcome', 32)]),
      page('/catalog', 'desktop', [header(true), text('Shirts', 64)]),
      page('/catalog', 'mobile', [burger(), text('Shirts', 32)]),
    ],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')
  const layout = files['app/layouts/default.vue']
  assert.ok(layout, Object.keys(files).join(', '))
  assert.match(layout, /v-if="\$route.path === '\/catalog'"/)
  assert.match(layout, />Menu</) // the narrow bar is in the layout too
  for (const f of ['app/pages/index.vue', 'app/pages/catalog.vue']) {
    const all = Object.entries(files)
      .filter(([k]) => k === f || k.startsWith('app/components/sections/'))
      .map(([, v]) => v)
      .join('\n')
    assert.ok(!/>(Menu|Catalog)</.test(all), all)
  }
})

test('a header whose link to the page itself is dropped on that page is still the shared header', () => {
  // The logo links home except on the home page; the cart links to the cart except on the cart page.
  const link = (route: string, to: string) => (route === to ? {} : { link: { type: 'page' as const, route: to } })
  const header = (route: string): IRBox => {
    const id = Math.random().toString()
    return {
      ...root([
        { ...link(route, '/'), ...text('Logo', 20), id: `${id}l` },
        { ...link(route, '/catalog'), ...text('Catalog', 16), id: `${id}c` },
        { ...link(route, '/cart'), ...text('Cart', 16), id: `${id}k` },
      ]),
      id,
      name: 'Navigation',
      height: 64,
    }
  }
  const doc: IRDocument = {
    pages: ['/', '/catalog', '/cart'].map((r) => page(r, 'desktop', [header(r), text(`Body ${r}`, 64)])),
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')
  const layout = files['app/layouts/default.vue']
  assert.ok(layout, Object.keys(files).join(', '))
  for (const to of ['/', '/catalog', '/cart']) assert.match(layout, new RegExp(`<NuxtLink to="${to}"`))
  assert.ok(!layout.includes('v-if'), layout)
  assert.ok(!files['app/pages/cart.vue'].includes('Logo'))
})

test('a header with variant switches (keys numbered per copy) is still the shared header', () => {
  // An announcement bar and a theme button: two switches, keyed state1, state2 on one page, state7, state8 on another.
  const header = (route: string, n: number): IRBox => {
    const sw = (key: string, a: string, b: string): IRNode => {
      const msg = (t: string, i: number): IRNode => ({
        ...text(t, 14),
        id: `${route}${t}`,
        timer: { after: 3000, link: { type: 'state', key, value: i } },
      })
      return { ...text('x', 14), kind: 'switch', id: `${route}${key}`, key, style: {}, states: [msg(a, 1), msg(b, 0)] } as IRNode
    }
    return {
      ...root([sw(`state${n}`, 'Free delivery', 'Free returns'), text('Logo', 20), sw(`state${n + 1}`, 'Moon', 'Sun')]),
      id: `${route}h`,
      name: 'Header',
      height: 64,
    }
  }
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [header('/', 1), text('Home', 64)]), page('/shop', 'desktop', [header('/shop', 7), text('Shop', 64)])],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')
  const layout = files['app/layouts/default.vue']
  assert.ok(layout?.includes('Free delivery'), Object.keys(files).join(', '))
  assert.ok(!files['app/pages/shop.vue'].includes('Free delivery'))
})

test('a header pinned to the top (Figma lists it last) is the shared header', () => {
  // One copy has "Clip content" on, with nothing to cut: still the same header.
  const header = (clip: boolean): IRBox => {
    const id = Math.random().toString()
    return {
      ...root([{ ...text('Menu', 16), id: `${id}m`, absolute: true }]),
      id,
      name: 'Header',
      width: 390,
      height: 80,
      absolute: true,
      fixed: true,
      layout: undefined,
      style: clip ? { clip: true } : {},
    }
  }
  const mobile = (route: string) => {
    const p = page(route, 'mobile', [text(`Body ${route}`, 32), header(route === '/')])
    p.root.width = 390
    return p
  }
  const { files } = generateProject({ pages: [mobile('/'), mobile('/catalog')], warnings: [] }, {}, 'shop')
  const layout = files['app/layouts/default.vue']
  assert.ok(layout, Object.keys(files).join(', '))
  assert.match(layout, /<header class="[^"]*fixed[^"]*">[\s\S]*>Menu</)
  assert.ok(!files['app/pages/index.vue'].includes('Menu'))
})

test('an inside border takes its width from the padding: the box keeps its designed size', () => {
  const button: IRBox = {
    ...root([text('Add to cart', 24)]),
    id: 'button',
    name: 'Button',
    width: 300,
    height: 56,
    sizing: { h: 'fixed', v: 'hug' },
    style: { border: { color: '#000000', width: 2, align: 'inside', dashed: false } },
    layout: { direction: 'row', gap: 0, wrap: false, padding: [16, 24, 16, 24], justify: 'center', align: 'center' },
  }
  const outline: IRBox = { ...button, id: 'outline', style: { border: { ...button.style.border!, align: 'outside' } } }
  const { files } = generateProject({ pages: [page('/', 'desktop', [button, outline])], warnings: [] }, {}, 'shop')
  const index = Object.values(files).join('\n')
  assert.match(index, /class="[^"]*py-3.5 px-5.5[^"]*border-\[2px\]/)
  assert.match(index, /class="[^"]*py-4 px-6[^"]*outline-\[2px\]/)
})

test('repeated blocks become one UI component with props', () => {
  const card = (title: string, price: string, route: string): IRBox => ({
    ...root([
      { ...text(title, 24), name: 'Product / Name' },
      { ...text(price, 18), name: 'Product / Price' },
      { ...text('Buy', 14), name: 'Action' },
    ]),
    id: title,
    name: `Product card / ${title}`,
    component: `Product card / ${title}`,
    width: 400,
    height: 200,
    link: { type: 'page', route },
  })
  const grid: IRBox = {
    ...root([card('Blue', '10 €', '/blue'), card('Red', '12 €', '/red')]),
    id: 'grid',
    name: 'Catalog',
    layout: { direction: 'row', gap: 24, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  }
  const { files } = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), grid])], warnings: [] }, {}, 'shop')

  const ui = files['app/components/ui/ProductCard.vue']
  assert.ok(ui, Object.keys(files).join(', '))
  assert.match(ui, /defineProps<\{ to: string; name: string; price: string \}>\(\)/)
  assert.match(ui, /<NuxtLink :to="to"/)
  assert.match(ui, />\{\{ name \}\}</)
  assert.match(ui, />Buy</) // same in every copy: stays a constant

  const section = files['app/components/sections/HomeCatalog.vue']
  assert.match(section, /<UiProductCard to="\/blue" name="Blue" price="10 €" class="w-100 min-w-0[^"]*" \/>/)
  assert.match(section, /<UiProductCard to="\/red" name="Red" price="12 €"/)
})

test('a page frame that hugs its content still has full-width sections', () => {
  const section: IRBox = { ...root([text('Hello', 32), text('World', 16)]), id: 'hero', name: 'Hero', height: 400 }
  const p = page('/', 'desktop', [text('Title', 64), section])
  p.root.sizing = { h: 'hug', v: 'hug' }
  const { files } = generateProject({ pages: [p], warnings: [] }, {}, 'shop')
  const hero = files['app/components/sections/HomeHero.vue']
  assert.ok(hero, Object.keys(files).join(', '))
  assert.match(hero, /<section class="(?![^"]*\bw-)/) // stretched by the page column
  assert.ok(!hero.includes('w-360'), hero)
})

test('a page wrapped in one frame of its own size: the inner frame is the page', () => {
  const section = (name: string): IRBox => ({ ...root([text(name, 32), text('Text', 16)]), id: name, name, height: 400 })
  const p = page('/', 'desktop', [])
  const inner: IRBox = {
    ...root([section('Hero'), section('About')]),
    id: 'inner',
    name: 'Homepage-Desktop',
    width: p.root.width,
    height: p.root.height,
    style: { fills: [{ type: 'solid', color: '#ffffff' }], clip: true },
  }
  p.root = {
    ...p.root,
    layout: undefined,
    children: [{ ...inner, absolute: true }],
    style: { fills: [{ type: 'solid', color: '#ffffff' }] },
  }
  const { files } = generateProject({ pages: [p], warnings: [] }, {}, 'shop')
  const sections = Object.keys(files).filter((f) => f.startsWith('app/components/sections/'))
  assert.deepEqual(sections.sort(), ['app/components/sections/HomeAbout.vue', 'app/components/sections/HomeHero.vue'])
})

test('auto-width text from a prop still never wraps', () => {
  const link = (label: string): IRBox => ({
    ...root([
      { ...text(label, 16), name: 'Label', sizing: { h: 'hug', v: 'hug' } },
      { ...text('→', 16), name: 'Arrow' },
    ]),
    id: label,
    name: 'Nav link',
    component: 'Nav link',
    width: 120,
    height: 40,
  })
  const nav: IRBox = {
    ...root([link('Plant pots'), link('Ceramics')]),
    id: 'nav',
    name: 'Nav',
    layout: { direction: 'row', gap: 24, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  }
  const { files } = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), nav])], warnings: [] }, {}, 'shop')
  const ui = files['app/components/ui/NavLink.vue']
  assert.ok(ui, Object.keys(files).join(', '))
  assert.match(ui, /class="whitespace-pre [^"]*">\{\{ label \}\}/)
  assert.ok(!/whitespace-nowrap/.test(ui), ui)
})

test('a prop named after a number is still a valid identifier', () => {
  const card = (price: string): IRBox => ({
    ...root([text('Chair', 24), { ...text(price, 18), name: '250' }]),
    id: price,
    name: 'Details',
    component: 'Details',
    width: 400,
    height: 200,
  })
  const grid: IRBox = {
    ...root([card('£250'), card('£300')]),
    id: 'grid',
    name: 'Catalog',
    layout: { direction: 'row', gap: 24, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  }
  const { files } = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), grid])], warnings: [] }, {}, 'shop')
  const ui = files['app/components/ui/Details.vue']
  assert.ok(ui, Object.keys(files).join(', '))
  assert.match(ui, /defineProps<\{ value250: string \}>\(\)/)
  assert.match(ui, /\{\{ value250 \}\}/)
})

test('variant switch: one v-if branch per state, clicks set the state', () => {
  const toB = { ...text('A', 16), id: 'a', link: { type: 'state' as const, key: 'state1', value: 1 } }
  const toA = { ...text('B', 16), id: 'b', link: { type: 'state' as const, key: 'state1', value: 0 } }
  const sw = {
    kind: 'switch' as const,
    id: 'sw',
    name: 'Toggle',
    key: 'state1',
    x: 0,
    y: 0,
    width: 200,
    height: 20,
    sizing: { h: 'fixed' as const, v: 'hug' as const },
    absolute: false,
    style: {},
    states: [toB, toA],
  }
  const index = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), sw])], warnings: [] }, {}, 'shop').files[
    'app/pages/index.vue'
  ]

  assert.match(index, /const state1 = ref\(0\)/)
  assert.match(index, /<template v-if="state1 === 0">\s*<button type="button"(?: class="[^"]*")? @click="state1 = 1"/)
  assert.match(index, /<template v-else-if="state1 === 1">\s*<button type="button"(?: class="[^"]*")? @click="state1 = 0"/)
})

test('scroll to: anchor link and an id on the target', () => {
  const target: IRBox = { ...root([]), id: 'music', name: '05 / Music' }
  const go = { ...text('Listen', 16), id: 'go', link: { type: 'scroll' as const, target: 'music' } }
  const index = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), go, target])], warnings: [] }, {}, 'shop').files[
    'app/pages/index.vue'
  ]

  // Scrolls like the prototype, without changing the address.
  assert.match(index, /<a href="#music" class="[^"]*cursor-pointer[^"]*" @click.prevent="scrollToSection\(\$router, 'music'\)">Listen<\/a>/)
  assert.match(index, /<div id="music" class=/)
})

test('google font url with italics', () => {
  assert.equal(
    googleFontUrl({ family: 'Open Sans', weights: new Set([700, 400]), italicWeights: new Set([400]), uses: 1 }),
    'https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,400;0,700;1,400&display=swap',
  )
})

test('symbols Google subsets leave out (arrows) get a stylesheet of their own (text=), other scripts a subset', () => {
  const arrow = text('Back', 16)
  arrow.spans[0].text = '← Назад, Łódź →'
  const config = generateProject({ pages: [page('/', 'desktop', [arrow])], warnings: [] }, {}, 'shop').files['nuxt.config.ts']
  assert.match(config, /family=Manrope:wght@700&display=swap&text=%E2%86%90%E2%86%92' }/)
  assert.match(config, /subsets: \['latin', 'cyrillic', 'latin-ext'\]/)
})

test('fonts: Google ones are linked, system ones used as is, others get @font-face and a warning', () => {
  const styled = (content: string, family: string, italic = false): IRText => {
    const t = text(content, 16)
    return { ...t, id: content, spans: [{ ...t.spans[0], style: { ...t.spans[0].style, family, weight: 500, italic } }] }
  }
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [text('Title', 64), styled('A', 'Satoshi'), styled('B', 'Satoshi', true), styled('C', 'Arial')])],
    warnings: [],
  }
  const { files, warnings } = generateProject(doc, {}, 'shop')
  const config = files['nuxt.config.ts']
  assert.match(config, /name: 'Manrope'/)
  assert.ok(!/Satoshi|Arial/.test(config), config)

  const css = files['app/assets/css/main.css']
  assert.match(
    css,
    /font-family: "Satoshi";\n {2}src: url\("\/fonts\/satoshi-500.woff2"\) format\("woff2"\);\n {2}font-weight: 500;\n {2}font-style: normal;/,
  )
  assert.match(css, /url\("\/fonts\/satoshi-500-italic.woff2"\)[\s\S]*font-style: italic;/)
  assert.ok(!/font-family: "Arial"/.test(css))

  assert.match(files['public/fonts/README.md'], /`satoshi-500-italic.woff2` \(weight 500, italic\)/)
  assert.deepEqual(
    warnings.map((w) => [w.nodeName, w.message.slice(0, 40)]),
    [['A', 'Font "Satoshi" is not on Google Fonts: p']],
  )
})

test('escapeText', () => {
  assert.equal(escapeText('a & b < {c}'), 'a &amp; b &lt; &#123;c&#125;')
})

test('a page frame without auto layout, blocks stacked by hand, becomes a column with spacers', () => {
  const block = (id: string, y: number, height: number): IRBox => ({
    ...root([text(`${id} text`, 16), text(`${id} more`, 16)]),
    id,
    name: id,
    y,
    height,
    absolute: true,
  })
  const p = page('/', 'desktop', [block('Content', 189, 5406), block('Header', 0, 189), block('Footer', 5606, 1120)])
  p.root.layout = undefined
  const stacked = stackPage(p.root)
  assert.deepEqual(
    stacked.children.map((c) => [c.name, c.absolute]),
    [
      ['Header', false],
      ['Content', false],
      ['Spacer', false],
      ['Footer', false],
    ],
  )
  assert.equal(stacked.children[2].height, 11)
  assert.equal(stacked.layout?.direction, 'col')

  const index = generateProject({ pages: [p], warnings: [] }, {}, 'shop').files['app/pages/index.vue']
  assert.ok(!/h-\[6726px\]|absolute/.test(index), index)
  assert.match(index, /<div class="h-\[11px\]" \/>/)

  // Overlapping layers are a real composition: left as designed.
  const overlap = page('/', 'desktop', [block('A', 0, 300), block('B', 200, 300)])
  overlap.root.layout = undefined
  assert.equal(stackPage(overlap.root), overlap.root)
})

test('hand-placed page: layers without text stay decoration, full-width blocks with text stack', () => {
  const block = (id: string, y: number, height: number, x = 0, width = 1440): IRBox => ({
    ...root([text(`${id} text`, 16), text(`${id} more`, 16)]),
    id,
    name: id,
    x,
    y,
    width,
    height,
    absolute: true,
  })
  const glow: IRBox = { ...root([]), id: 'glow', name: 'Bg Decorations', x: -308, y: -182, width: 1963, height: 6216, absolute: true }
  const p = page('/', 'desktop', [glow, block('Footer', 4472, 1120), block('Marquee', 4032, 407, -167, 1752), block('Body', 0, 4032)])
  p.root.layout = undefined
  const stacked = stackPage(p.root)
  assert.deepEqual(
    stacked.children.map((c) => [c.name, c.absolute]),
    [
      ['Bg Decorations', true],
      ['Body', false],
      ['Marquee', false],
      ['Spacer', false],
      ['Footer', false],
    ],
  )
})

test('a header drawn as loose layers above the sections becomes one row, and the page a column', () => {
  const block = (id: string, y: number, height: number, x: number, width: number): IRBox => ({
    ...root([text(`${id} text`, 16)]),
    id,
    name: id,
    x,
    y,
    width,
    height,
    absolute: true,
  })
  const logo = { ...text('Publish Ninja', 20), id: 'logo', x: 12, y: 23, width: 141, height: 28, absolute: true }
  const burger: IRBox = { ...root([]), id: 'menu', name: 'Navigation Grid', x: 382, y: 32, width: 37, height: 22, absolute: true }
  const p = page('/', 'mobile', [
    block('Footer', 900, 400, 0, 430),
    block('Services', 300, 500, 32, 367),
    burger,
    block('Hero', 75, 200, 22, 387),
    logo,
  ])
  p.root = { ...p.root, width: 430, height: 1300, layout: undefined }
  const stacked = stackPage(p.root)
  assert.equal(stacked.layout?.direction, 'col')
  const header = stacked.children.find((c) => c.name === 'Header') as IRBox
  assert.deepEqual(
    header.children.map((c) => c.id),
    ['menu', 'logo'],
  )
  assert.equal(header.height, 54)
})

test('a plain wrapper around the sections is dropped', () => {
  const section = (id: string): IRBox => ({ ...root([text(`${id} title`, 32), text(`${id} body`, 16)]), id, name: id, height: 600 })
  const body: IRBox = { ...root([section('Navbar'), section('Hero'), section('Features')]), id: 'body', name: 'Body' }
  const unwrapped = unwrapBody({ ...root([body, section('Footer')]), id: 'page' })
  assert.deepEqual(
    unwrapped.children.map((c) => c.name),
    ['Navbar', 'Hero', 'Features', 'Footer'],
  )
  // A section with a background is a real block, not a wrapper.
  const filled: IRBox = { ...body, style: { fills: [{ type: 'solid', color: '#000000' }] } }
  assert.equal(unwrapBody({ ...root([filled]), id: 'page' }).children[0], filled)
})

test('scroll: notation links a menu overlay to a section of the page; the menu hides where nothing opens it', () => {
  const features: IRBox = { ...root([text('Everything you need', 32), text('Lorem', 16)]), id: 'features', name: 'Features' }
  const burger = { ...text('☰', 16), id: 'burger', link: { type: 'overlay' as const, overlay: 'Menu' } }
  const mobile = page('/', 'mobile', [burger, features])
  mobile.root.width = 390
  const desktop = page('/', 'desktop', [
    { ...text('Logo', 16), id: 'logo' },
    { ...features, id: 'features-d' },
  ])
  const item = { ...text('Features', 16), id: 'item', name: 'scroll:Features', role: { type: 'scroll' as const, target: 'Features' } }
  const menu = {
    id: 'Menu',
    name: 'Menu',
    position: 'top-center' as const,
    closeOnOutside: true,
    root: { ...root([item]), id: 'menu', width: 390 },
  }
  const { files } = generateProject({ pages: [mobile, desktop], overlays: [menu], warnings: [] }, {}, 'shop')

  assert.match(
    files['app/components/overlays/Menu.vue'],
    /<a href="\/#features"(?: class="[^"]*")? @click.prevent="overlay = null; scrollToSection\(\$router, 'features', '\/'\)"[^>]*>Features<\/a>/,
  )
  assert.match(files['app/utils/scrollToSection.ts'], /scrollIntoView\(\{ behavior: 'smooth' \}\)/)
  assert.match(files['app/components/overlays/Menu.vue'], /role="dialog"[^>]*class="[^"]*lg:hidden/)
  assert.match(Object.values(files).join('\n'), /id="features"/)
})

test('a section hugging a page-wide block is full width, and so is the block', () => {
  const inner: IRBox = { ...root([text('© 2026', 14), text('Contacts', 14)]), id: 'inner', name: 'Inner', height: 300 }
  const footer: IRBox = { ...root([inner]), id: 'footer', name: 'Footer', sizing: { h: 'hug', v: 'hug' }, height: 300 }
  const { files } = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), footer])], warnings: [] }, {}, 'shop')
  const section = files['app/components/sections/HomeFooter.vue']
  assert.ok(section, Object.keys(files).join(', '))
  assert.match(section, /<section class="(?![^"]*\bw-)/) // stretched by the page column
  assert.ok(!/w-360/.test(section), section)
})

test('a fixed header sticks to the top; a "Manual" overlay opens where it was placed', () => {
  const header: IRBox = { ...root([text('Logo', 20), text('Menu', 16)]), id: 'nav', name: 'Navbar', height: 72, fixed: true }
  const hero: IRBox = { ...root([text('Big title', 64), text('Lead', 16)]), id: 'hero', name: 'Hero', height: 600 }
  const burger = { ...text('☰', 16), id: 'burger', link: { type: 'overlay' as const, overlay: 'Menu' } }
  const menu = {
    id: 'Menu',
    name: 'Menu',
    position: 'manual' as const,
    offset: { x: 0, y: 72, full: true },
    closeOnOutside: true,
    root: { ...root([text('Features', 16), text('Pricing', 16)]), id: 'menu', width: 390 },
  }
  const p = page('/', 'mobile', [header, burger, hero])
  p.root.width = 390
  const { files } = generateProject({ pages: [p], overlays: [menu], warnings: [] }, {}, 'shop')
  assert.match(files['app/components/sections/HomeNavbar.vue'], /<section class="[^"]*sticky top-0 z-40/)
  assert.match(files['app/assets/css/main.css'], /scroll-padding-top: 72px;/)
  const overlay = files['app/components/overlays/Menu.vue']
  assert.match(overlay, /items-start justify-start/)
  assert.match(overlay, /class="relative w-full max-h-screen overflow-y-auto[^"]*mt-18/)
})

test('a full-width row without text (logos) is a block when it is not under other blocks', () => {
  const block = (id: string, y: number, height: number, withText = true): IRBox => ({
    ...root(withText ? [text(`${id} a`, 16), text(`${id} b`, 16)] : [{ ...root([]), id: `${id}-logo`, name: 'Logo', width: 100 }]),
    id,
    name: id,
    x: id === 'Logos' ? 1.5 : 0,
    width: id === 'Logos' ? 1438 : 1440,
    y,
    height,
    absolute: true,
  })
  const p = page('/', 'desktop', [block('Hero', 0, 600), block('Logos', 600, 40, false), block('Features', 640, 500)])
  p.root.layout = undefined
  assert.deepEqual(
    stackPage(p.root).children.map((c) => [c.name, c.absolute]),
    [
      ['Hero', false],
      ['Logos', false],
      ['Features', false],
    ],
  )
})

test('links from two designs to one merged section share its single anchor', () => {
  const section = (id: string, name: string): IRBox => ({
    ...root([text('Ready to decide?', 32), text('Start now', 16)]),
    id,
    name,
    height: 400,
  })
  const go = (id: string, target: string) => ({ ...text('Log In', 16), id, link: { type: 'scroll' as const, target } })
  const mobile = page('/', 'mobile', [go('m-link', 'm-login'), section('m-login', 'Log in')])
  mobile.root.width = 390
  const desktop = page('/', 'desktop', [go('d-link', 'd-frame'), section('d-frame', 'Frame')])
  const { files } = generateProject({ pages: [mobile, desktop], warnings: [] }, {}, 'shop')
  const all = Object.values(files).join('\n')
  const ids = [...all.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  const hrefs = [...all.matchAll(/href="#([^"]+)"/g)].map((m) => m[1])
  assert.equal(ids.length, 1, all)
  assert.ok(hrefs.length >= 1 && hrefs.every((h) => h === ids[0]), `${hrefs} -> ${ids}`)
})

test('hover and press variants become hover:/active: classes, inner layers group-hover:', () => {
  const label = (color: string): IRText => {
    const t = text('Sign Up', 16)
    return { ...t, id: `label-${color}`, spans: [{ ...t.spans[0], style: { ...t.spans[0].style, color } }] }
  }
  const button = (fill: string, color: string, id: string): IRBox => ({
    ...root([label(color)]),
    id,
    name: 'Button',
    width: 120,
    height: 40,
    style: { fills: [{ type: 'solid', color: fill }] },
  })
  const btn: IRBox = {
    ...button('#7d5ba6', '#ffffff', 'btn'),
    hover: { node: button('#ffffff', '#7d5ba6', 'btn-hover'), duration: 200, easing: 'cubic-bezier(0.3,-0.05,0.7,-0.5)' },
    press: { node: button('#5e4480', '#ffffff', 'btn-press') },
  }
  const index = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), btn])], warnings: [] }, {}, 'shop').files[
    'app/components/sections/HomeButton.vue'
  ]
  assert.match(
    index,
    /class="[^"]*bg-\[#7d5ba6\][^"]*hover:bg-white[^"]*transition duration-200 ease-\[cubic-bezier\(0\.3,-0\.05,0\.7,-0\.5\)\][^"]*active:bg-\[#5e4480\][^"]*group"/,
  )
  assert.match(index, /<p class="[^"]*group-hover:text-\[#7d5ba6\][^"]*text-white[^"]*">Sign Up<\/p>/)
})

test('a hover button in one design and the plain form around it in another stay two elements', () => {
  const button = (id: string, fill: string): IRBox => ({
    ...root([{ ...text('Subscribe', 14), id: `${id}-label` }]),
    id,
    name: 'Button',
    width: 160,
    height: 50,
    style: { fills: [{ type: 'solid', color: fill }] },
  })
  const hoverable = (id: string): IRBox => ({ ...button(id, '#ff4d1a'), hover: { node: button(`${id}-hover`, '#121212') } })
  const mobile = page('/', 'mobile', [text('Get first dibs', 32), hoverable('m-btn')])
  mobile.root.width = 390
  const form: IRBox = { ...root([hoverable('d-btn')]), id: 'form', name: 'Form', width: 535, height: 52 }
  const desktop = page('/', 'desktop', [text('Get first dibs', 44), form])
  const html = Object.values(generateProject({ pages: [mobile, desktop], warnings: [] }, {}, 'shop').files).join('\n')
  // The form (535 wide on desktop) never takes the phone button's hover.
  const formTag = html.match(/<\w+ class="[^"]*535px[^"]*"/)?.[0] ?? ''
  assert.ok(formTag && !formTag.includes('hover:'), html)
  assert.match(html, /class="[^"]*lg:hidden[^"]*hover:bg-\[#121212\]/)
})

test('a cropped background on the mobile design is dropped where the desktop design has none', () => {
  const photo = { type: 'image' as const, asset: 'image:p', fit: 'cover' as const, crop: { x: 0.1, y: 0, w: 0.9, h: 1 } }
  const campaign = (fills: IRBox['style']['fills'], id: string): IRBox => ({
    ...root([text('Wear what you feel', 48), text('Music lives further', 13)]),
    id,
    name: '04 / Campaign',
    height: 480,
    style: { fills },
  })
  const mobile = page('/', 'mobile', [campaign([photo], 'm')])
  mobile.root.width = 390
  const desktop = page('/', 'desktop', [campaign([{ type: 'solid', color: '#080808' }], 'd')])
  const { files } = generateProject({ pages: [mobile, desktop], warnings: [] }, { 'image:p': '/images/p.png' }, 'shop')
  const section = files['app/components/sections/HomeCampaign.vue']
  assert.ok(section && !section.includes('style='), section)
  // A resized WebP, prerendered: nothing links to a background for the crawler to find it.
  assert.match(section, /bg-\[url\(\/_ipx\/w_3200&f_webp&q_85\/images\/p\.png\)\][^"]*lg:bg-none/)
  assert.ok(files['nuxt.config.ts'].includes("routes: [\n        '/_ipx/w_3200&f_webp&q_85/images/p.png',"), files['nuxt.config.ts'])
})

test('an overlay opens with the prototype animation: always mounted, its own v-if inside a Transition', () => {
  const open = { ...text('Menu', 16), id: 'open', link: { type: 'overlay' as const, overlay: 'Menu' } }
  const menu = {
    id: 'Menu',
    name: 'Menu',
    position: 'top-right' as const,
    closeOnOutside: true,
    animation: { kind: 'move' as const, from: 'right' as const, duration: 300, easing: 'ease-out' },
    root: { ...root([text('Features', 16), text('Pricing', 16)]), id: 'menu', width: 320 },
  }
  const { files } = generateProject(
    { pages: [page('/', 'desktop', [text('Title', 64), open])], overlays: [menu], warnings: [] },
    {},
    'shop',
  )
  assert.match(files['app/app.vue'], /<OverlaysMenu \/>/)
  const overlay = files['app/components/overlays/Menu.vue']
  assert.match(
    overlay,
    /<Transition :duration="300" enter-active-class="[^"]*\*:last:transition-transform \*:last:duration-300 \*:last:ease-out"/,
  )
  assert.match(overlay, /enter-from-class="\*:first:opacity-0 \*:last:translate-x-full"/)
  assert.match(overlay, /<div v-if="overlay === 'Menu'" role="dialog"/)
})

test('an overlay keeps its height; a screen-tall one at an edge fills any screen', () => {
  const open = (o: string) => ({ ...text(o, 16), id: `open-${o}`, link: { type: 'overlay' as const, overlay: o } })
  const overlay = (name: string, position: 'top-right' | 'center', height: number) => ({
    id: name,
    name,
    position,
    closeOnOutside: true,
    root: {
      ...root([text('Your bag', 16)]),
      id: name.toLowerCase(),
      width: 440,
      height,
      sizing: { h: 'fixed' as const, v: 'fixed' as const },
    },
  })
  const { files } = generateProject(
    {
      pages: [page('/', 'desktop', [text('Title', 64), open('Cart'), open('Dialog')])],
      overlays: [overlay('Cart', 'top-right', 900), overlay('Dialog', 'center', 900)],
      warnings: [],
    },
    {},
    'shop',
  )
  assert.match(files['app/components/overlays/Cart.vue'], /class="relative w-110 max-w-full h-screen max-h-screen/)
  assert.match(files['app/components/overlays/Dialog.vue'], /class="relative w-110 max-w-full h-225 max-h-screen/)
})

test('colors from Figma variables and styles: named classes and one @theme entry each', () => {
  const t = text('Buy now', 16)
  const label: IRText = {
    ...t,
    id: 'label',
    spans: [{ ...t.spans[0], style: { ...t.spans[0].style, color: '#ffffff', colorToken: 'style:t' } }],
  }
  const button: IRBox = {
    ...root([label]),
    id: 'btn',
    name: 'Button',
    width: 160,
    height: 48,
    style: {
      fills: [{ type: 'solid', color: '#7d5ba6', token: 'var:p' }],
      border: { color: '#312442', token: 'var:b', width: 1, align: 'inside', dashed: false },
    },
  }
  // The same variable in another mode (another value): stays a plain value, nothing looks different.
  const other: IRBox = { ...button, id: 'btn2', style: { fills: [{ type: 'solid', color: '#9a7bc4', token: 'var:p' }] }, children: [] }
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [text('Title', 64), button, { ...button, id: 'btn3' }, other])],
    warnings: [],
    tokens: { 'var:p': 'Colors/Primary', 'var:b': 'Colors/Brand/Dark', 'style:t': 'Text/On primary' },
  }
  const { files } = generateProject(doc, {}, 'shop')
  const css = files['app/assets/css/main.css']
  assert.match(css, /--color-primary: #7d5ba6;/)
  assert.match(css, /--color-brand-dark: #312442;/)
  assert.match(css, /--color-text-on-primary: #ffffff;/)
  const all = Object.values(files).join('\n')
  assert.match(all, /bg-primary/)
  assert.match(all, /border-brand-dark/)
  assert.match(all, /text-text-on-primary/)
  assert.match(all, /bg-\[#9a7bc4\]/)
  assert.ok(!all.includes('bg-[#7d5ba6]'), 'the token color is never written as a value')
  assert.ok(!css.includes('data-scheme'), 'no light and dark modes in Figma: none on the site')

  // Light and Dark modes without a button that sets them: the site shows the colors as drawn, like the prototype.
  const schemes = { 'var:p': { light: '#7d5ba6', dark: '#c9b3ff' } }
  const drawn = generateProject({ ...doc, schemes }, {}, 'shop').files
  assert.ok(!drawn['app/assets/css/main.css'].includes('#c9b3ff') && !drawn['app/utils/setScheme.ts'])

  // A "Set variable mode" button: the drawn (light) value in @theme, the dark one once it's pressed.
  const toggle = { ...text('Dark mode', 16), id: 'toggle', link: { type: 'scheme' as const, scheme: 'dark' as const } }
  // A moon icon in a frame: an icon-only button, named for screen readers.
  const moon: IRNode = {
    ...text('x', 1),
    kind: 'svg',
    id: 'moon',
    name: 'Moon',
    width: 24,
    height: 24,
    style: {},
    asset: 'svg:moon',
  } as IRNode
  const iconButton: IRBox = {
    ...root([moon]),
    id: 'theme',
    name: 'Mode=Light',
    width: 24,
    height: 24,
    link: { type: 'scheme', scheme: 'dark' },
  }
  const withButton = generateProject(
    {
      ...doc,
      schemes,
      pages: [{ ...doc.pages[0], root: { ...doc.pages[0].root, children: [...doc.pages[0].root.children, toggle, iconButton] } }],
    },
    { 'svg:moon': '/icons/moon.svg' },
    'shop',
  ).files
  const dark = withButton['app/assets/css/main.css']
  assert.match(dark, /:root\[data-scheme='dark'\] \{\n {2}--color-primary: #c9b3ff;\n\}/)
  assert.ok(!/data-scheme[\s\S]*--color-brand-dark/.test(dark), 'a variable without modes stays as it is')
  assert.match(Object.values(withButton).join('\n'), /@click="setScheme\('dark'\)">Dark mode<\/button>/)
  assert.match(withButton['app/utils/setScheme.ts'], /document\.documentElement\.dataset\.scheme = scheme/)
  assert.match(Object.values(withButton).join('\n'), /<button type="button" aria-label="Dark mode"[^>]*@click="setScheme\('dark'\)"/)
})

test('an icon in one color variable is painted by CSS, so it changes with the color theme', () => {
  const icon = (id: string, color?: { color: string; token?: string }) => ({
    kind: 'svg' as const,
    id,
    name: 'Icon',
    x: 0,
    y: 0,
    width: 24,
    height: 24,
    sizing: { h: 'fixed' as const, v: 'fixed' as const },
    absolute: false,
    style: {},
    asset: `svg:${id}`,
    ...(color ? { color } : {}),
  })
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [text('Title', 64), icon('bag', { color: '#121212', token: 'var:t' }), icon('logo')])],
    warnings: [],
    tokens: { 'var:t': 'text' },
    schemes: { 'var:t': { light: '#121212', dark: '#f3f2ee' } },
  }
  const { files } = generateProject(doc, { 'svg:bag': '/icons/bag.svg', 'svg:logo': '/icons/logo.svg' }, 'shop')
  const vue = Object.values(files).join('\n')
  assert.match(
    vue,
    /<span aria-hidden="true" class="[^"]*bg-text mask-\[url\(\/icons\/bag\.svg\)\] mask-contain mask-center mask-no-repeat" \/>/,
  )
  assert.match(vue, /<img [^>]*src="\/icons\/logo\.svg"/, 'an icon without a color variable stays an image')
})

test('text styles from Figma: text-<style> classes and @theme size, line height, tracking, weight', () => {
  const styled = (content: string, size: number, token?: string): IRText => {
    const t = text(content, size)
    const style = {
      ...t.spans[0].style,
      lineHeight: { unit: 'px' as const, value: size * 1.2 },
      letterSpacing: { unit: '%' as const, value: 2 },
    }
    return { ...t, id: `${content}-${size}`, spans: [{ ...t.spans[0], style: token ? { ...style, textToken: token } : style }] }
  }
  const doc: IRDocument = {
    pages: [
      page('/', 'desktop', [styled('Big title', 64, 'style:h1'), styled('Subtitle', 32, 'style:h2'), styled('Other', 32, 'style:h2')]),
    ],
    warnings: [],
    tokens: { 'style:h1': 'Heading/H1', 'style:h2': 'Heading/H2' },
  }
  const { files } = generateProject(doc, {}, 'shop')
  const css = files['app/assets/css/main.css']
  assert.match(
    css,
    /--text-h1: 64px;\n {2}--text-h1--line-height: 76\.8px;\n {2}--text-h1--letter-spacing: 0\.02em;\n {2}--text-h1--font-weight: 700;/,
  )
  const index = files['app/pages/index.vue']
  // The group every style sits in ("Heading/") is dropped. No font-manrope: Manrope is the page font (--font-sans).
  assert.match(index, /<h1 class="[^"]*">Big title<\/h1>/)
  assert.match(index, /<h1 class="(?![^"]*font-manrope)[^"]*text-h1">/)
  assert.match(files['app/assets/css/main.css'], /--font-sans: "Manrope", sans-serif;/)
  assert.ok(!/text-\[64px\]|leading-\[76\.8px\]/.test(index), index)

  // Mobile with the style, desktop without: plain values, so the desktop line height stays exact.
  const mobile = page('/', 'mobile', [styled('Big title', 32, 'style:h1')])
  mobile.root.width = 390
  const desktop = page('/', 'desktop', [styled('Big title', 64)])
  const mixed = generateProject({ pages: [mobile, desktop], warnings: [], tokens: { 'style:h1': 'Heading/H1' } }, {}, 'shop').files[
    'app/pages/index.vue'
  ]
  assert.match(mixed, /text-\[32px\][^"]*lg:text-\[64px\]/)
  assert.ok(!mixed.includes('text-heading-h1'), mixed)
})

test('semantics: a divider line is an <hr>, copies of one block in a row a list, heading levels skip none', () => {
  const member = (name: string): IRBox => ({
    ...root([
      { ...text(name, 18), name: 'Member / Name' },
      { ...text(`${name} plays`, 14), name: 'Member / Role' },
    ]),
    id: name,
    name: `Member / ${name}`,
    component: `Member / ${name}`,
    width: 300,
    height: 80,
  })
  const members: IRBox = {
    ...root([member('Ann'), member('Bo'), member('Cy')]),
    id: 'members',
    name: 'Members',
    layout: { direction: 'row', gap: 24, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  }
  const line: IRBox = {
    ...root([]),
    id: 'line',
    name: 'Divider',
    width: 960,
    height: 1,
    style: { fills: [{ type: 'solid', color: '#d7d7d2' }] },
  }
  const team: IRBox = { ...root([text('Team', 24), line, members]), id: 'team', name: 'Team' }
  const { files } = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), team])], warnings: [] }, {}, 'band')
  const vue = Object.entries(files)
    .filter(([p]) => p.endsWith('.vue'))
    .map(([, v]) => v)
    .join('\n')

  assert.match(vue, /<hr class="[^"]*border-\[#d7d7d2\]/)
  assert.match(vue, /<ul class="[^"]*">\s*<UiMember /)
  assert.match(files['app/components/ui/Member.vue'], /<template>\s*<li[\s>][\s\S]*<\/li>\s*<\/template>/)
  // No 32px+ heading below the h1: the 24px one is an h2, not an h3.
  assert.match(vue, /<h2 [^>]*>Team<\/h2>/)
})

test("names: no page words twice, no Figma default names, no props named after one copy's text", () => {
  const item = (label: string): IRBox => ({
    ...root([text('Size', 14), { ...text(label, 18), name: label }]),
    id: label,
    name: 'Frame 12',
    width: 200,
    height: 80,
    style: { fills: [{ type: 'solid', color: '#eeeeee' }] },
  })
  const cart: IRBox = {
    ...root([item('Small'), item('Large')]),
    id: 'cart',
    name: '01 / Cart',
    style: { fills: [{ type: 'solid', color: '#ffffff' }] },
  }
  const intro: IRBox = { ...root([text('Your picks', 16)]), id: 'intro', name: 'Frame 3' }
  const doc: IRDocument = { pages: [{ ...page('/cart', 'desktop', [text('Cart', 64), cart, intro]), title: 'Cart' }], warnings: [] }
  const { files } = generateProject(doc, {}, 'shop')
  const names = Object.keys(files).join(', ')

  assert.ok(files['app/components/sections/Cart.vue'], names) // not CartCart
  assert.ok(files['app/components/sections/CartSection.vue'], names) // not CartFrame3
  assert.match(files['app/components/ui/CartItem.vue'] ?? '', /defineProps<\{ text: string \}>\(\)/, names) // not Frame12 / small
})

test('copies named after their content are items of their list: Chips -> Chip, Category -> CategoryItem', () => {
  const row = (label: string, count: string): IRBox => ({
    ...root([
      { ...text(label, 14), name: label },
      { ...text(count, 12), name: count },
    ]),
    id: label,
    name: label,
    width: 200,
    height: 40,
  })
  const list = (name: string, labels: string[]): IRBox => ({
    ...root([{ ...root(labels.map((l, i) => row(l, String(i + 3)))), id: name, name }]),
    id: `${name}-section`,
    name: 'Toolbar',
  })
  const doc: IRDocument = {
    pages: [
      page('/', 'desktop', [text('Shop', 64), list('Chips', ['Tops', 'Bottoms', 'Jackets'])]),
      page('/about', 'desktop', [text('About', 64), list('Category', ['Shoes', 'Caps', 'Socks'])]),
    ],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')
  const names = Object.keys(files).join(', ')
  assert.ok(!names.includes('Tops') && !names.includes('Shoes'), names)
  assert.ok(files['app/components/ui/Chip.vue'] || files['app/components/ui/CategoryItem.vue'], names)
})

test('text without styles, used often: a type scale of h1, h2…, body, small… with the weight as a class', () => {
  const many = (size: number, n: number) => Array.from({ length: n }, (_, i) => ({ ...text(`T${size}-${i}`, size), id: `t${size}-${i}` }))
  const doc: IRDocument = {
    pages: [page('/', 'desktop', [...many(48, 3), ...many(32, 3), ...many(16, 6), ...many(12, 3), ...many(20, 1)])],
    warnings: [],
  }
  const { files } = generateProject(doc, {}, 'shop')
  const css = files['app/assets/css/main.css']
  for (const [name, size] of [
    ['body', 16],
    ['h1', 48],
    ['h2', 32],
    ['small', 12],
  ])
    assert.ok(css.includes(`--text-${name}: ${size}px;`), `${name}: ${css}`)
  assert.ok(!css.includes('--text-body--font-weight'), css)
  const index = files['app/pages/index.vue']
  assert.ok(/font-bold text-body/.test(index) && index.includes('text-h2') && !index.includes('text-[16px]'), index)
  assert.ok(index.includes('text-[20px]'), 'a size used once stays a value') // a one-off is not a step of the scale

  // A longer scale than h1…h6 is named by size.
  const sizes = [72, 64, 56, 48, 40, 36, 32, 16]
  const long = generateProject(
    {
      pages: [
        page(
          '/',
          'desktop',
          sizes.flatMap((n) => many(n, n === 16 ? 6 : 3)),
        ),
      ],
      warnings: [],
    },
    {},
    'shop',
  )
  assert.ok(long.files['app/assets/css/main.css'].includes('--text-72: 72px;') && long.files['app/pages/index.vue'].includes('text-16'))
})

test('a block named after its own text is not named after that text: a clickable one is a Button', () => {
  const button = (id: string, label: string, route: string): IRBox => ({
    ...root([{ ...text(label, 14), name: label }, text('→', 14)]),
    id,
    name: 'До оформлення',
    width: 200,
    height: 56,
    style: { fills: [{ type: 'solid', color: '#000000' }] },
    link: { type: 'page', route },
  })
  const doc: IRDocument = {
    pages: [
      page('/', 'desktop', [
        text('Cart', 64),
        { ...root([text('Total', 16), button('a', 'До оформлення', '/checkout')]), id: 's1', name: 'Summary' },
      ]),
      page('/checkout', 'desktop', [
        text('Checkout', 64),
        { ...root([text('Contacts', 24), text('Phone', 16), button('b', 'Підтвердити', '/')]), id: 's2', name: 'Summary' },
      ]),
    ],
    warnings: [],
  }
  const names = Object.keys(generateProject(doc, {}, 'shop').files).join(', ')
  assert.ok(names.includes('ui/Button.vue') && !names.includes('DoOformlennia'), names)
})

test('"After delay": a timer on the page and per variant state; hover delays become delay classes', () => {
  const slide = (t: string, next: number) => ({
    ...text(t, 16),
    id: t,
    timer: { after: 3000, link: { type: 'state' as const, key: 'state1', value: next } },
  })
  const carousel = {
    kind: 'switch' as const,
    id: 'sw',
    name: 'Carousel',
    key: 'state1',
    x: 0,
    y: 0,
    width: 200,
    height: 20,
    sizing: { h: 'fixed' as const, v: 'hug' as const },
    absolute: false,
    style: {},
    states: [slide('One', 1), slide('Two', 0)],
  }
  const box = (id: string, fill: string): IRBox => ({
    ...root([]),
    id,
    name: 'Chip',
    width: 80,
    height: 40,
    style: { fills: [{ type: 'solid', color: fill }] },
  })
  const chip: IRBox = { ...box('chip', '#eeeeee'), hover: { node: box('chip-hover', '#dddddd'), delay: 200, leaveDelay: 500 } }
  const splash = page('/', 'desktop', [text('Title', 64), carousel, chip])
  splash.root.timer = { after: 2000, link: { type: 'page', route: '/home' } }
  const { files } = generateProject({ pages: [splash], warnings: [] }, {}, 'shop')
  const index = files['app/pages/index.vue']

  assert.match(index, /if \(import\.meta\.server\) return\n {2}const timer = setTimeout\(\(\) => \{ navigateTo\('\/home'\) \}, 2000\)/)
  assert.match(
    index,
    /if \(import\.meta\.server \|\| state1\.value !== 0\) return\n {2}const timer = setTimeout\(\(\) => \{ state1\.value = 1 \}, 3000\)/,
  )
  assert.match(index, /state1\.value !== 1\) return\n {2}const timer = setTimeout\(\(\) => \{ state1\.value = 0 \}/)
  const vue = Object.values(files).join('\n')
  assert.match(vue, /hover:bg-\[#dddddd\] transition duration-0 hover:delay-200 delay-500/)
})

test('a hover look with other words or another icon shows them in place', () => {
  const icon = (asset: string) => ({
    kind: 'svg' as const,
    id: `icon-${asset}`,
    name: 'Icon',
    x: 0,
    y: 0,
    width: 16,
    height: 16,
    sizing: { h: 'fixed' as const, v: 'fixed' as const },
    absolute: false,
    style: {},
    asset,
  })
  const button = (label: string, asset: string, id: string): IRBox => ({
    ...root([
      { ...text(label, 16), id: `${id}-label` },
      { ...icon(asset), id: `${id}-icon` },
    ]),
    id,
    name: 'Button',
    width: 160,
    height: 40,
    layout: { direction: 'row', gap: 8, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'center' },
  })
  const btn: IRBox = { ...button('Buy', 'svg:cart', 'btn'), hover: { node: button('Add to cart', 'svg:plus', 'btn-hover') } }
  const assets = { 'svg:cart': '/icons/cart.svg', 'svg:plus': '/icons/plus.svg' }
  const { files } = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), btn])], warnings: [] }, assets, 'shop')
  const vue = Object.values(files).join('\n')

  assert.match(vue, /<span class="group-hover:hidden">Buy<\/span><span class="hidden group-hover:inline">Add to cart<\/span>/)
  assert.match(vue, /<img src="\/icons\/cart.svg" alt="" class="[^"]*group-hover:hidden" \/>/)
  assert.match(vue, /<img src="\/icons\/plus.svg" alt="" class="[^"]*hidden group-hover:block" \/>/)
  assert.match(vue, /class="[^"]*\bgroup\b/)
})

test('a hoverable button inside a hoverable card reacts to its own hover only', () => {
  const colored = (t: IRText, color: string, id: string): IRText => ({
    ...t,
    id,
    spans: [{ ...t.spans[0], style: { ...t.spans[0].style, color } }],
  })
  const box = (id: string, name: string, children: IRBox['children'], fill: string): IRBox => ({
    ...root(children),
    id,
    name,
    width: 300,
    height: 120,
    style: { fills: [{ type: 'solid', color: fill }] },
  })
  const button = (label: string, id: string): IRBox => box(id, 'Button', [colored(text('Buy', 16), label, `${id}-label`)], '#000000')
  const btn: IRBox = { ...button('#ffffff', 'btn'), hover: { node: button('#ff0000', 'btn-h') } }
  const card = (title: string, fill: string, inner: IRBox, id: string) =>
    box(id, 'Card', [colored(text('Shirt', 24), title, `${id}-title`), inner], fill)
  const cardBox: IRBox = {
    ...card('#111111', '#eeeeee', btn, 'card'),
    hover: { node: card('#0000ff', '#dddddd', button('#ffffff', 'btn2'), 'card-h') },
  }
  const { files } = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), cardBox])], warnings: [] }, {}, 'shop')
  const vue = Object.values(files).join('\n')

  assert.match(vue, /class="[^"]*hover:bg-\[#dddddd\][^"]*\bgroup\b/) // the card
  assert.match(vue, /group-hover:text-\[#0000ff\][^>]*>Shirt/) // its title follows the card
  assert.match(vue, /class="[^"]*\bgroup\/button\b/) // the button: a named group
  assert.match(vue, /group-hover\/button:text-\[#ff0000\][^>]*>Buy/) // its label follows the button only
  assert.doesNotMatch(vue, /group-hover:text-\[#ff0000\]/)
})

test('a hand-placed page with sections centered inside its margins is a column', () => {
  const section = (name: string, y: number): IRBox => ({
    ...root([text(name, 32), text('Text', 16)]),
    id: name,
    name,
    x: 111,
    y,
    width: 1058,
    height: 400,
    absolute: true,
  })
  const p = page('/', 'desktop', [])
  p.root = { ...p.root, layout: undefined, width: 1280, height: 900, children: [section('Hero', 20), section('About', 460)] }
  const index = generateProject({ pages: [p], warnings: [] }, {}, 'shop').files['app/pages/index.vue']
  assert.match(index, /class="[^"]*\bflex-col\b[^"]*\bitems-center\b/)
  assert.ok(!index.includes('h-[900px]'), index)
})

test('a section drawn the same on several pages is one component, named without the page', () => {
  const section = (name: string, content: string): IRBox => ({ ...root([text(content, 16)]), id: `${name}:${content}`, name, height: 100 })
  const pages = ['/', '/about'].map((r) =>
    page(r, 'desktop', [section('Hero', `Welcome to ${r}`), section('Instagram', 'Follow us'), section('Story', `More on ${r}`)]),
  )
  const { files } = generateProject({ pages, warnings: [] }, {}, 'shop')
  assert.ok(files['app/components/sections/Instagram.vue'])
  assert.ok(!files['app/components/sections/HomeInstagram.vue'])
  for (const f of ['app/pages/index.vue', 'app/pages/about.vue']) assert.match(files[f], /<SectionsInstagram \/>/)
})

test('components are numbered without gaps when a repeated block only occurs inside another component', () => {
  const box = (id: string, children: IRBox['children'], fill?: string): IRBox => ({
    ...root(children),
    id,
    name: 'Frame 1',
    width: 300,
    height: 100,
    style: fill ? { fills: [{ type: 'solid', color: fill }] } : {},
  })
  const row = (id: string) =>
    box(id, [
      { ...text('Check', 16), id: `${id}-t` },
      { ...text('Item', 16), id: `${id}-u` },
    ])
  const card = (id: string) => box(id, [{ ...text('Plan', 24), id: `${id}-t` }, row(`${id}-a`), row(`${id}-b`)])
  const tile = (id: string) =>
    box(id, [
      { ...text('Tile', 20), id: `${id}-t` },
      { ...text('Text', 14), id: `${id}-u` },
    ])
  const section = box('s', [card('c1'), card('c2'), tile('t1'), tile('t2')])
  const { files } = generateProject({ pages: [page('/', 'desktop', [text('Title', 64), section])], warnings: [] }, {}, 'shop')
  const ui = Object.keys(files).filter((f) => f.startsWith('app/components/ui/'))
  assert.deepEqual(ui.sort(), ['app/components/ui/Block.vue', 'app/components/ui/Block2.vue'])
  assert.match(files['app/components/sections/HomeSection.vue'], /<UiBlock2 \/>/)
})

test('icons of a hover look are exported with the page', async () => {
  const { previewPaths } = await import('../src/plugin/assets.ts')
  const icon = (id: string): IRNode => ({ ...text(id, 16), kind: 'svg', id, name: 'Icon', asset: `svg:${id}` }) as IRNode
  const button: IRBox = { ...root([icon('plus')]), id: 'btn', hover: { node: root([icon('check')]) } }
  assert.deepEqual(Object.keys(previewPaths([root([button])])), ['svg:plus', 'svg:check'])
})
