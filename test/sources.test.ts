import assert from 'node:assert/strict'
import { test } from 'node:test'
import { componentName, sourcesOf } from '../src/core/sources.ts'

test('Nuxt component names from paths', () => {
  assert.equal(componentName('app/components/sections/HomeHero.vue'), 'SectionsHomeHero')
  assert.equal(componentName('app/components/ui/ProductCard.vue'), 'UiProductCard')
  assert.equal(componentName('app/pages/index.vue'), null)
})

test('a page with its sections, composables and layout', () => {
  const files = {
    'app/pages/shop.vue': '<template><SectionsShopContent /><SectionsShopContent /></template>',
    'app/components/sections/ShopContent.vue': '<script setup>const p = useCollection()</script><template><UiCard /></template>',
    'app/components/ui/Card.vue': '<template><div /></template>',
    'app/components/sections/Unused.vue': '',
    'app/composables/useCollection.ts': 'export function useCollection() {}',
    'app/layouts/default.vue': '<template><slot /></template>',
  }
  assert.deepEqual(sourcesOf(files, 'app/pages/shop.vue'), [
    'app/pages/shop.vue',
    'app/components/sections/ShopContent.vue',
    'app/components/ui/Card.vue',
    'app/composables/useCollection.ts',
    'app/layouts/default.vue',
  ])
  files['app/pages/shop.vue'] = 'definePageMeta({ layout: false })'
  assert.deepEqual(sourcesOf(files, 'app/pages/shop.vue'), ['app/pages/shop.vue'])
})
