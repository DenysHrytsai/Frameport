import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sameSvg } from '../src/core/hash.ts'

test('sameSvg: the same vector exported a fraction of a pixel apart', () => {
  const svg = (y: string, color = 'white') =>
    `<svg width="31" height="36"><path d="M15.1415 ${y}C12.7 32.3 1.6 24.4Z" stroke="${color}"/></svg>`
  assert.ok(sameSvg(svg('34.9472'), svg('34.9477')))
  assert.ok(!sameSvg(svg('34.9472'), svg('35.1')))
  assert.ok(!sameSvg(svg('34.9472'), svg('34.9472', 'black')))
  assert.ok(!sameSvg(svg('34.9472'), `${svg('34.9472')}<rect/>`))
})
