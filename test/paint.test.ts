import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conicGeometry, gradientAngle, isNoopMultiply, radialGeometry, stripNoopMultiply, toHex } from '../src/core/paint.ts'

test('toHex', () => {
  assert.equal(toHex({ r: 1, g: 1, b: 1 }), '#ffffff')
  assert.equal(toHex({ r: 0, g: 0, b: 0 }, 0.9), '#000000e6')
  assert.equal(toHex({ r: 0.1176, g: 0.1176, b: 0.1176 }), '#1e1e1e')
})

test('gradientAngle', () => {
  assert.equal(
    gradientAngle(
      [
        [1, 0, 0],
        [0, 1, 0],
      ],
      100,
      50,
    ),
    90,
  ) // left -> right
  assert.equal(
    gradientAngle(
      [
        [-1, 0, 1],
        [0, 1, 0],
      ],
      100,
      50,
    ),
    270,
  ) // right -> left
  assert.equal(
    gradientAngle(
      [
        [0, 1, 0],
        [1, 0, 0],
      ],
      100,
      50,
    ),
    180,
  ) // top -> bottom
  assert.equal(
    gradientAngle(
      [
        [0, -1, 1],
        [1, 0, 0],
      ],
      100,
      50,
    ),
    0,
  ) // bottom -> top
})

test('white in multiply mode is a no-op, in the IR and in exported SVG', () => {
  assert.ok(isNoopMultiply('MULTIPLY', '#ffffff'))
  assert.ok(!isNoopMultiply('NORMAL', '#ffffff'))
  assert.ok(!isNoopMultiply('MULTIPLY', '#f0f0f0'))
  const svg =
    '<svg><rect width="24" height="24" fill="white" style="mix-blend-mode:multiply"/><rect width="4" height="4" fill="white"/><path fill="white"/></svg>'
  assert.equal(stripNoopMultiply(svg), '<svg><rect width="4" height="4" fill="white"/><path fill="white"/></svg>')
})

test('radialGeometry', () => {
  const near = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} vs ${b}`))
  // Figma's default: a circle filling the layer.
  let g = radialGeometry(
    [
      [1, 0, 0],
      [0, 1, 0],
    ],
    200,
    100,
  )
  near(g.center, [0.5, 0.5])
  near(g.radius, [0.5, 0.5])
  // Twice as small (scale 2 in gradient space), moved to the top left quarter.
  g = radialGeometry(
    [
      [2, 0, 0],
      [0, 2, 0],
    ],
    100,
    100,
  )
  near(g.center, [0.25, 0.25])
  near(g.radius, [0.25, 0.25])
  // A turned circle is still the same circle.
  const c = Math.cos(Math.PI / 4)
  g = radialGeometry(
    [
      [c, -c, 0.5],
      [c, c, 0.5 - c],
    ],
    100,
    100,
  )
  near(g.radius, [0.5, 0.5])
})

test('conicGeometry: center and start direction of an angular gradient', () => {
  // Figma's default starts along the gradient's x axis: to the right, 90deg in CSS.
  const g = conicGeometry(
    [
      [1, 0, 0],
      [0, 1, 0],
    ],
    200,
    100,
  )
  assert.deepEqual(g.center, [0.5, 0.5])
  assert.equal(g.angle, 90)
  // Turned a quarter: it starts downwards.
  assert.equal(
    conicGeometry(
      [
        [0, 1, 0],
        [-1, 0, 1],
      ],
      100,
      100,
    ).angle,
    180,
  )
})
