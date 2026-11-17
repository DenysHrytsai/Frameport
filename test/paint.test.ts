import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gradientAngle, toHex } from '../src/core/paint.ts'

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
