import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pascal, slugify, transliterate } from '../src/core/slug.ts'

test('pascal case component names', () => {
  assert.equal(pascal('Menu — Open'), 'MenuOpen')
  assert.equal(pascal('Кошик'), 'Koshyk')
  assert.equal(pascal('404 page'), 'Component404Page')
  assert.equal(pascal('—'), 'Component')
})

test('transliterates Ukrainian (KMU 2010)', () => {
  assert.equal(transliterate('Мій дім це ти'), 'mii dim tse ty')
  assert.equal(transliterate('Їжак Юрій Яна Євген Йосип'), 'yizhak yurii yana yevhen yosyp')
  assert.equal(transliterate('Згорани'), 'zghorany')
  assert.equal(transliterate("м'ята"), 'miata')
  assert.equal(transliterate('Щука'), 'shchuka')
})

test('slugifies names', () => {
  assert.equal(slugify('Product — Мій дім це ти'), 'product-mii-dim-tse-ty')
  assert.equal(slugify('Order confirmation'), 'order-confirmation')
  assert.equal(slugify('  Café & Bar!! '), 'cafe-bar')
  assert.equal(slugify('Step 2'), 'step-2')
  assert.equal(slugify('—'), '')
})
