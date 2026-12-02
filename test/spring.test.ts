import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateProject } from '../src/core/generate/index.ts'
import { springCurve, springEasing, springName } from '../src/core/generate/spring.ts'
import type { IRBox } from '../src/core/ir.ts'

test('spring names: presets by their physics, custom ones by theirs', () => {
  assert.equal(springName('spring(1,600,15)'), 'bouncy')
  assert.equal(springName(springEasing([1, 200, 12.5])), 'spring-1-200-12_5')
  assert.equal(springName('ease-out'), null)
})

test('spring curve: from 0 to 1, a bouncy one overshoots, a slow one does not', () => {
  const values = (c: string) => c.slice('linear('.length, -1).split(', ').map(Number)
  const bouncy = values(springCurve('spring(1,600,15)', 800))
  assert.equal(bouncy[0], 0)
  assert.equal(bouncy.at(-1), 1)
  assert.ok(Math.max(...bouncy) > 1.05)
  assert.ok(Math.max(...values(springCurve('spring(1,80,20)', 1000))) <= 1)
})

test('a hover with a spring: ease-<name> class and its linear() curve in @theme', () => {
  const box = (id: string, fill: string): IRBox => ({
    kind: 'box',
    id,
    name: 'Chip',
    x: 0,
    y: 0,
    width: 80,
    height: 40,
    sizing: { h: 'fixed', v: 'fixed' },
    absolute: false,
    style: { fills: [{ type: 'solid', color: fill }] },
    children: [],
  })
  const chip: IRBox = { ...box('chip', '#eeeeee'), hover: { node: box('chip-h', '#dddddd'), duration: 800, easing: 'spring(1,600,15)' } }
  const root: IRBox = {
    ...box('root', '#ffffff'),
    width: 1440,
    height: 900,
    children: [chip],
    layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
  }
  const { files } = generateProject(
    { pages: [{ id: 'p', name: 'Home', title: 'Home', route: '/', breakpoint: 'desktop', root }], warnings: [] },
    {},
    'site',
  )

  assert.match(Object.values(files).join('\n'), /transition duration-\[800ms\] ease-bouncy/)
  assert.match(files['app/assets/css/main.css'], /--ease-bouncy: linear\(0, [\d., ]+, 1\);/)
})
