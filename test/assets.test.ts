import assert from 'node:assert/strict'
import test from 'node:test'
import type { IRNode } from '../src/core/ir.ts'
import { fetchAssets } from '../src/plugin/assets.ts'

const image = (id: string) => ({ kind: 'image', id, name: 'Hero', asset: `baked:${id}`, fit: 'cover', style: {} }) as unknown as IRNode

test('fetchAssets: rotated copies of one picture are rendered once', async () => {
  let renders = 0
  const layer = (x: number, more: object = {}) => ({
    type: 'RECTANGLE',
    width: 900,
    height: 600,
    absoluteTransform: [
      [0.966, 0.259, x],
      [-0.259, 0.966, 0],
    ],
    fills: [{ type: 'IMAGE', imageHash: 'a' }],
    cornerRadius: 0,
    exportAsync: async () => new Uint8Array([renders++]), // the bytes differ on every render
    ...more,
  })
  const nodes: Record<string, object> = {
    1: layer(0),
    2: layer(100.4), // elsewhere on the canvas: the same picture
    3: layer(0, { width: 400 }),
    4: layer(0, { fills: [{ type: 'IMAGE', imageHash: 'b' }] }),
    5: layer(0, { cornerRadius: Symbol('mixed') }), // can't tell: rendered on its own
    6: layer(0, { cornerRadius: Symbol('mixed') }),
  }
  Object.assign(globalThis, { figma: { getNodeByIdAsync: async (id: string) => nodes[id] } })
  const { paths, files } = await fetchAssets(Object.keys(nodes).map(image), [], () => {})
  assert.equal(renders, 5)
  assert.equal(Object.keys(files).length, 5)
  assert.equal(paths['baked:1'], paths['baked:2'])
  assert.equal(new Set(Object.values(paths)).size, 5)
})
