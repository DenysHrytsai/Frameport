import assert from 'node:assert/strict'
import { test } from 'node:test'
import { linesIn } from '../src/core/fonts.ts'
import { escapeAttr, escapeJs, textBody } from '../src/core/generate/markup.ts'
import { clips, gridColumns, nodeClasses, sp, textClasses } from '../src/core/generate/tailwind.ts'
import type { IRBox, IRNode, IRText, IRTrack } from '../src/core/ir.ts'

const ctx = { assets: { 'image:abc': '/images/hero.png' } }

function box(over: Partial<IRBox> = {}): IRBox {
  return {
    kind: 'box',
    id: '1',
    name: 'Box',
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    sizing: { h: 'fixed', v: 'fixed' },
    absolute: false,
    style: {},
    children: [],
    ...over,
  }
}

const has = (node: IRNode, parent: IRBox | null, ...expected: string[]) => {
  const { cls } = nodeClasses(node, parent, ctx)
  for (const c of expected) assert.ok(cls.includes(c), `expected "${c}" in [${cls.join(' ')}]`)
  return cls
}

test('spacing scale vs arbitrary values', () => {
  assert.equal(sp('w', 32), 'w-8')
  assert.equal(sp('gap', 10), 'gap-2.5')
  assert.equal(sp('w', 31), 'w-[31px]')
  assert.equal(sp('left', -12), 'left-[-12px]')
  assert.equal(sp('p', 0), 'p-0')
})

test('auto layout -> flex', () => {
  const b = box({
    layout: { direction: 'col', gap: 16, wrap: false, padding: [24, 32, 24, 32], justify: 'between', align: 'center' },
  })
  const parent = box({
    width: 500,
    layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })
  has(b, parent, 'flex', 'flex-col', 'gap-4', 'py-6', 'px-8', 'justify-between', 'items-center')
})

test('grid auto layout -> CSS grid: tracks, gaps, spans, placement only where the order differs', () => {
  const flex: IRTrack = { type: 'flex', value: 1 }
  const cell = (row: number, col: number, colSpan = 1) => ({
    row,
    col,
    rowSpan: 1,
    colSpan,
    justify: 'auto' as const,
    align: 'auto' as const,
  })
  const card = (id: string, c: ReturnType<typeof cell>, over: Partial<IRBox> = {}) =>
    box({ id, sizing: { h: 'fill', v: 'fill' }, cell: c, ...over })
  const grid = (children: IRBox[], cols = [flex, flex, flex]) =>
    box({
      width: 960,
      height: 600,
      children,
      layout: {
        direction: 'row',
        gap: 24,
        crossGap: 24,
        wrap: true,
        padding: [0, 0, 0, 0],
        justify: 'start',
        align: 'start',
        grid: { cols, rows: [flex, flex] },
      },
    })

  // In order: CSS puts each card where Figma has it.
  const wide = card('a', cell(0, 0, 2))
  const ordered = grid([wide, card('b', cell(0, 2)), card('c', cell(1, 0))])
  has(ordered, null, 'grid', 'grid-cols-3', 'gap-6')
  const cls = has(wide, ordered, 'col-span-2')
  assert.ok(!cls.some((c) => c.startsWith('col-start') || c.startsWith('w-')), cls.join(' '))

  // Out of order (or a gap left empty): every card names its cell.
  const late = card('b', cell(1, 2), { sizing: { h: 'fixed', v: 'hug' }, width: 120 })
  const shuffled = grid([card('a', cell(0, 1)), late])
  has(late, shuffled, 'col-start-3', 'row-start-2', 'w-30', 'self-start')

  // Unequal columns are spelled out.
  has(
    grid(
      [],
      [
        { type: 'fixed', value: 240 },
        { type: 'flex', value: 2 },
        { type: 'hug', value: 1 },
      ],
    ),
    null,
    'grid-cols-[240px_minmax(0,2fr)_auto]',
  )
})

test('full-bleed: wide-screen padding keeps content centered at design width', () => {
  const page = box({
    width: 1440,
    layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 80, 0, 80], justify: 'start', align: 'start' },
  })
  has(page, null, 'px-page-80/1440') // utility in main.css
  has({ ...page, layout: { ...page.layout!, padding: [0, 80.5, 0, 80.5] } }, null, 'px-[max(80.5px,_calc((100%_-_1440px)_/_2_+_80.5px))]')
})

test('full-bleed: absolute layers stretch or stay centered', () => {
  const hero = box({ width: 1440, height: 700 })
  // parentBleed = true: hero is a full-width section
  const bg = nodeClasses(box({ absolute: true, x: 0, width: 1440, height: 700 }), hero, ctx, true).cls
  assert.ok(bg.includes('left-0') && bg.includes('right-0') && !bg.includes('w-360'), bg.join(' '))
  const photo = nodeClasses(box({ absolute: true, x: 820, width: 560, height: 700 }), hero, ctx, true).cls
  // Right half of the design: anchored right, centered frame on wide screens, ≥ 60px from the edge on narrow ones.
  assert.ok(photo.includes('right-[max(60px,_calc(50%_-_660px))]') && photo.includes('w-140'), photo.join(' '))
  const text = nodeClasses(box({ absolute: true, x: 80, width: 600, height: 100 }), hero, ctx, true).cls
  assert.ok(text.includes('left-[max(80px,_calc(50%_-_640px))]'), text.join(' '))
  // A stretched <img> needs an explicit width, or it keeps its intrinsic aspect ratio.
  const img = nodeClasses(
    { ...box({ absolute: true, x: 0, width: 1440, height: 700 }), kind: 'image', asset: 'image:abc', fit: 'cover' } as IRNode,
    hero,
    ctx,
    true,
  ).cls
  assert.ok(img.includes('left-0') && img.includes('right-0') && img.includes('w-full'), img.join(' '))
  const overlay = nodeClasses(box({ absolute: true, x: 0, width: 1000, height: 700 }), hero, ctx, true).cls
  assert.ok(overlay.includes('left-0') && overlay.includes('w-[calc((100%_-_1440px)_/_2_+_1000px)]'), overlay.join(' '))
  // Centered in the design (a logo in a header without auto layout): stays centered on narrow screens too.
  const header = box({ width: 440, height: 80 })
  const logoImg = { ...box({ absolute: true, x: 126, width: 188, height: 45 }), kind: 'image', asset: 'image:abc', fit: 'cover' } as IRNode
  const logo = nodeClasses(logoImg, header, ctx, true).cls
  assert.ok(logo.includes('left-1/2') && logo.includes('-translate-x-1/2') && logo.includes('w-47'), logo.join(' '))
  // A centered heading keeps its side margins on a narrow screen instead of spilling over both edges.
  const title = nodeClasses(box({ absolute: true, x: 24, width: 392, height: 90 }), header, ctx, true).cls
  const inset = 'max(24px,_calc(50%_-_196px))'
  assert.ok(title.includes(`left-[${inset}]`) && title.includes(`right-[${inset}]`) && !title.includes('w-98'), title.join(' '))
})

test('a hugging row in a column never gets wider than the column', () => {
  const col = box({
    width: 440,
    layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 24, 0, 24], justify: 'start', align: 'start' },
  })
  const row = box({
    width: 392,
    sizing: { h: 'hug', v: 'hug' },
    layout: { direction: 'row', gap: 12, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })
  has(row, col, 'max-w-full')
})

test('fixed width is fluid in a column, shrinkable in a row', () => {
  const col = box({
    width: 1440,
    layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 80, 0, 80], justify: 'start', align: 'start' },
  })
  // The column stretches its children (the CSS default), so a full-width child needs no width class.
  assert.ok(!has(box({ width: 1280 }), col).some((c) => c.startsWith('w-')))
  const narrow = has(box({ width: 300 }), col, 'max-w-75')
  assert.ok(!narrow.includes('w-75'))
  // Centered children don't stretch: the width is set.
  const centered = box({ ...col, layout: { ...col.layout!, align: 'center' } })
  has(box({ width: 300 }), centered, 'w-full', 'max-w-75')

  const row = box({
    width: 600,
    layout: { direction: 'row', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })
  has(box({ width: 200 }), row, 'w-50', 'min-w-0')

  // A column that hugs its content takes its width from the fixed child: no w-full there.
  const hugCol = box({
    width: 240,
    sizing: { h: 'hug', v: 'hug' },
    layout: { direction: 'col', gap: 8, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })
  const cls = has(box({ width: 240 }), hugCol, 'w-60', 'max-w-full')
  assert.ok(!cls.includes('w-full'), cls.join(' '))
})

test("radius: Tailwind's scale when exact, else px", () => {
  has(box({ style: { radius: 8 } }), null, 'rounded-lg')
  has(box({ style: { radius: 10 } }), null, 'rounded-[10px]')
  has(box({ style: { radius: [6, 6, 0, 0] } }), null, 'rounded-tl-md', 'rounded-tr-md')
  has(box({ width: 14, height: 14, style: { radius: 'ellipse' } }), null, 'rounded-full') // a circle
  has(box({ width: 20, height: 14, style: { radius: 'ellipse' } }), null, 'rounded-[50%]') // an oval
})

test('absolute children follow constraints', () => {
  const parent = box({ width: 1000, height: 500 })
  has(box({ absolute: true, x: 10, y: 20, width: 100, height: 50 }), parent, 'absolute', 'left-2.5', 'top-5', 'w-25')
  has(box({ absolute: true, x: 890, y: 20, width: 100, height: 50, constraints: { h: 'max', v: 'min' } }), parent, 'right-2.5')
  has(
    box({ absolute: true, x: 450, y: 0, width: 100, height: 50, constraints: { h: 'center', v: 'min' } }),
    parent,
    'left-1/2',
    '-translate-x-1/2',
  )
})

test('background layers: solid, gradient, image', () => {
  has(box({ style: { fills: [{ type: 'solid', color: '#1e1e1e' }] } }), null, 'bg-[#1e1e1e]')
  has(
    box({
      style: {
        fills: [
          {
            type: 'linear-gradient',
            angle: 90,
            stops: [
              { color: '#000000e5', position: 0 },
              { color: '#00000000', position: 1 },
            ],
          },
        ],
      },
    }),
    null,
    'bg-[linear-gradient(90deg,#000000e5_0%,#00000000_100%)]',
  )
  has(
    box({ style: { fills: [{ type: 'image', asset: 'image:abc', fit: 'cover' }] } }),
    null,
    'bg-[url(/_ipx/w_200&f_webp&q_85/images/hero.png)]',
    'bg-cover',
  )
})

test('text style', () => {
  const cls = textClasses({
    family: 'Open Sans',
    weight: 700,
    italic: false,
    size: 18,
    lineHeight: { unit: 'px', value: 26 },
    letterSpacing: { unit: '%', value: 5 },
    color: '#ffffff',
    case: 'upper',
  })
  assert.deepEqual(cls, ['font-open-sans', 'font-bold', 'text-[18px]', 'leading-6.5', 'tracking-[0.05em]', 'text-[#ffffff]', 'uppercase'])
})

test('overflow scrolling: the frame scrolls without a scrollbar, its cards keep their width', () => {
  const card = box({ id: 'c', width: 300, height: 200 })
  const strip = box({
    width: 360,
    height: 200,
    style: { clip: true, scroll: 'x' },
    children: [card, { ...card, id: 'd', x: 316 }],
    layout: { direction: 'row', gap: 16, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })
  const cls = has(
    strip,
    box({
      width: 400,
      height: 300,
      children: [strip],
      layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
    }),
    'overflow-x-auto',
    '[scrollbar-width:none]',
  )
  assert.ok(!cls.includes('overflow-hidden'), cls.join(' '))
  // A page scrolls as the window does: no scroll box of its own.
  const page = nodeClasses({ ...strip, style: { scroll: 'y' } }, null, ctx).cls
  assert.ok(!page.some((c) => c.includes('auto') || c.includes('scrollbar')), page.join(' '))
  const kid = has(card, strip, 'w-75', 'shrink-0')
  assert.ok(!kid.includes('min-w-0'), kid.join(' '))
})

test('a rounded bar that clips and hugs its content never shrinks below it in a full column', () => {
  const col = {
    direction: 'col' as const,
    gap: 16,
    wrap: false,
    padding: [0, 0, 0, 0] as [number, number, number, number],
    justify: 'start' as const,
    align: 'start' as const,
  }
  const bar = box({
    width: 304,
    height: 34,
    sizing: { h: 'fill', v: 'hug' },
    style: { clip: true, radius: 999 },
    layout: { ...col, direction: 'row' },
  })
  const section = box({ width: 304, height: 702, children: [bar], layout: col })
  has(bar, section, 'shrink-0')
  const plain = nodeClasses({ ...bar, style: {} }, section, ctx).cls
  assert.ok(!plain.includes('shrink-0'), plain.join(' '))
})

test('gradient text, angular gradients and turned layers', () => {
  const stops = [
    { color: '#ff0000', position: 0 },
    { color: '#0000ff', position: 1 },
  ]
  const style = {
    family: 'Inter',
    weight: 400,
    italic: false,
    size: 16,
    lineHeight: 'auto' as const,
    letterSpacing: { unit: 'px' as const, value: 0 },
  }
  const text = textClasses({ ...style, color: '#000000', gradient: { type: 'linear-gradient', angle: 90, stops } })
  assert.ok(
    text.includes('bg-[linear-gradient(90deg,#ff0000_0%,#0000ff_100%)]') &&
      text.includes('bg-clip-text') &&
      text.includes('text-transparent'),
  )
  assert.ok(!text.includes('text-[#000000]'), 'the flat color would paint over the gradient')

  has(
    box({ style: { fills: [{ type: 'conic-gradient', center: [0.5, 0.5], angle: 90, stops }] } }),
    null,
    'bg-[conic-gradient(from_90deg_at_50%_50%,#ff0000_0%,#0000ff_100%)]',
  )
  has(box({ rotation: -12 }), null, '-rotate-12')
  has(box({ rotation: 7.5 }), null, 'rotate-[7.5deg]')
})

test('auto line height is the font own, not the 1.5 of leading-normal', () => {
  const cls = textClasses({
    family: 'Inter',
    weight: 400,
    italic: false,
    size: 16,
    lineHeight: 'auto',
    letterSpacing: { unit: 'px', value: 0 },
    color: '#000000',
  })
  assert.ok(cls.includes('leading-[normal]'), cls.join(' '))
})

test('auto-width text does not wrap', () => {
  const t: IRText = {
    kind: 'text',
    id: 't',
    name: 'Label',
    x: 0,
    y: 0,
    width: 80,
    height: 20,
    sizing: { h: 'hug', v: 'hug' },
    absolute: false,
    style: {},
    align: 'left',
    spans: [],
  }
  const row = box({ layout: { direction: 'row', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' } })
  has(t, row, 'whitespace-nowrap')
})

test('a cropped background image shows the same part of the image as in Figma', () => {
  // The layer shows the middle half of the image horizontally, the top third vertically.
  const b = box({ style: { fills: [{ type: 'image', asset: 'image:abc', fit: 'cover', crop: { x: 0.25, y: 0, w: 0.5, h: 1 / 3 } }] } })
  const { cls } = nodeClasses(b, null, ctx)
  // Classes, not an inline style: another design's width can drop the picture (lg:bg-none).
  assert.ok(cls.includes('bg-size-[200%_300%]') && cls.includes('bg-position-[50%_0%]'), cls.join(' '))
})

test('half a pixel off the edge is still the edge', () => {
  const page = box({ width: 375, height: 800 })
  // Header at x = 0.5 in a 375 frame: full width, not a centered 374px block.
  const header = nodeClasses(box({ absolute: true, x: 0.5, width: 375, height: 120 }), page, ctx, true).cls
  assert.ok(header.includes('left-0') && header.includes('right-0'), header.join(' '))
})

test('a layered background (photo under a dark tint) is classes too', () => {
  const b = box({
    style: {
      fills: [
        { type: 'image', asset: 'image:abc', fit: 'cover' },
        { type: 'solid', color: '#0000007d' },
      ],
    },
  })
  const { cls } = nodeClasses(b, null, ctx)
  assert.ok(cls.includes('bg-[linear-gradient(#0000007d,#0000007d),url(/_ipx/w_200&f_webp&q_85/images/hero.png)]'), cls.join(' '))
  assert.ok(cls.includes('bg-size-[auto,cover]') && cls.includes('bg-no-repeat'), cls.join(' '))
})

test('"Clip content" only when it cuts something', () => {
  const child = box({ x: 0, y: 0, width: 100, height: 50 })
  assert.equal(clips(box({ style: { clip: true }, children: [child] })), false)
  assert.equal(clips(box({ style: { clip: true }, children: [{ ...child, x: 20 }] })), true) // sticks out
  assert.equal(clips(box({ style: { clip: true, radius: 8 }, children: [child] })), true)
  const border = { color: '#000000', width: 1, align: 'inside' as const, dashed: false }
  assert.equal(clips(box({ style: { clip: true, border }, children: [child] })), true)
  assert.equal(clips(box({ style: { clip: true }, children: [{ ...child, style: { shadows: [] as never[] } }] })), true)
})

test('items-start only where it changes something', () => {
  const col = (children: IRNode[]) =>
    box({ children, layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' } })
  assert.ok(!has(col([box()]), null).includes('items-start')) // a fixed child has its own width
  has(col([box({ sizing: { h: 'hug', v: 'hug' } })]), null, 'items-start') // a hugging one would stretch
})

test('equal boxes filling a row become a grid', () => {
  const card = box({ width: 302, height: 400 })
  const row = box({
    width: 1280,
    sizing: { h: 'hug', v: 'hug' },
    children: [card, card, card, card],
    layout: { direction: 'row', gap: 24, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })
  assert.equal(gridColumns(row), 4)
  has(row, null, 'grid', 'grid-cols-4', 'gap-6')
  assert.ok(!has(card, row).some((c) => c.startsWith('w-'))) // a cell takes its column's width
  assert.equal(gridColumns({ ...row, children: [card, { ...card, width: 200 }] }), 0)
  assert.equal(gridColumns({ ...row, layout: { ...row.layout!, justify: 'between' } }), 0)
})

test('an SVG icon gets no fill, border or shadow classes: the file draws them', () => {
  const icon: IRNode = {
    ...box({
      style: { fills: [{ type: 'solid', color: '#7f56d9' }], border: { color: '#000000', width: 1, align: 'inside', dashed: false } },
    }),
    kind: 'svg',
    asset: 'svg:1',
  } as unknown as IRNode
  const { cls } = nodeClasses(icon, null, ctx)
  assert.ok(!cls.some((c) => c.startsWith('bg-') || c.startsWith('border')), cls.join(' '))
})

test('a picture drawn wider than its frame is not capped at 100%', () => {
  const photo = (width: number) =>
    ({ ...box({ absolute: true, x: -50, width, height: 500 }), kind: 'image', asset: 'image:abc', fit: 'cover' }) as IRNode
  const card = box({ width: 400, height: 300 })
  has(photo(600), card, 'max-w-none')
  assert.ok(!nodeClasses(photo(300), card, ctx).cls.includes('max-w-none'))
})

test('a picture that hugs (nothing inside) keeps its drawn size', () => {
  const col = box({
    width: 400,
    height: 600,
    layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })
  const photo = {
    ...box({ width: 330, height: 200, sizing: { h: 'hug', v: 'hug' } }),
    kind: 'image',
    asset: 'image:abc',
    fit: 'cover',
  } as IRNode
  has(photo, col, 'w-full', 'aspect-33/20')
})

test('a photo with "Lock aspect ratio" filling the width keeps its ratio: one class at every card width', () => {
  const col = (width: number) =>
    box({ width, height: 600, layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' } })
  const photo = (width: number, height: number, ratio?: [number, number]) =>
    ({
      ...box({ width, height, sizing: { h: 'fill', v: 'fixed' }, ...(ratio ? { ratio } : {}) }),
      kind: 'image',
      asset: 'image:abc',
      fit: 'cover',
    }) as IRNode
  has(photo(300, 375, [300, 375]), col(300), 'aspect-4/5')
  has(photo(314.67, 393.33, [300, 375]), col(314.67), 'aspect-4/5')
  const free = has(photo(300, 375), col(300), 'h-[375px]')
  assert.ok(!free.some((c) => c.startsWith('aspect-')), 'without the lock the height stays as drawn')
})

test('a radial gradient fill', () => {
  const glow = box({
    style: {
      fills: [
        {
          type: 'radial-gradient',
          center: [0.5, 0.25],
          radius: [0.5, 0.75],
          stops: [
            { color: '#e8d9ff', position: 0 },
            { color: '#ffffff00', position: 1 },
          ],
        },
      ],
    },
  })
  has(glow, null, 'bg-[radial-gradient(50%_75%_at_50%_25%,#e8d9ff_0%,#ffffff00_100%)]')
})

test('a laid-out box of fixed height grows with its content, unless the design overflows it already', () => {
  const col = box({
    width: 400,
    height: 1000,
    layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })
  const inner = (childHeight: number) =>
    box({
      width: 400,
      height: 300,
      layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
      children: [box({ height: childHeight })],
    })
  has(inner(200), col, 'min-h-75')
  has(inner(340), col, 'h-75')
})

test('pictures that fill a row both ways keep their drawn ratio', () => {
  const row = box({
    width: 500,
    height: 240,
    layout: { direction: 'row', gap: 20, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  })
  const photo = {
    ...box({ width: 240, height: 240, sizing: { h: 'fill', v: 'fill' } }),
    kind: 'image',
    asset: 'image:abc',
    fit: 'cover',
  } as IRNode
  has(photo, row, 'flex-1', 'aspect-square')
})

test('a truncated text box shows as many lines as its height holds', () => {
  assert.equal(linesIn(82, 21, 'auto'), 3)
  assert.equal(linesIn(48, 16, { unit: 'px', value: 24 }), 2)
  assert.equal(linesIn(10, 16, { unit: '%', value: 150 }), 1)
})

test('a carriage return in Figma text is a line break, never a raw one in an attribute or a string', () => {
  assert.equal(escapeAttr('Track\rOrder'), 'Track&#10;Order')
  assert.equal(escapeAttr('a\r\nb\nc'), 'a&#10;b&#10;c')
  assert.equal(textBody('a\rb'), 'a<br />b')
  assert.equal(escapeJs("it's\r1"), "'it\\'s\\n1'")
})
