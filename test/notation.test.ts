import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fieldName, parseNotation } from '../src/core/notation.ts'

test('plain layer names are not notation', () => {
  for (const name of ['Product / Name', "Field / Ім'я", 'Step 1: Contacts', 'Note: draft', 'Label']) {
    assert.deepEqual(parseNotation(name), { problems: [] }, name)
  }
})

test('fields with rules', () => {
  assert.deepEqual(parseNotation('input:firstName [required, min=2]').role, {
    type: 'field',
    control: 'input',
    name: 'firstName',
    rules: { required: true, min: 2 },
  })
  assert.deepEqual(parseNotation('Input:Email [ required , email ]').role, {
    type: 'field',
    control: 'input',
    name: 'email',
    rules: { required: true, type: 'email' },
  })
  assert.deepEqual(parseNotation("select:delivery [required, options=Нова пошта|Укрпошта|Кур'єр]").role, {
    type: 'field',
    control: 'select',
    name: 'delivery',
    rules: { required: true, options: ['Нова пошта', 'Укрпошта', "Кур'єр"] },
  })
  assert.deepEqual(parseNotation('textarea:comment').role, { type: 'field', control: 'textarea', name: 'comment', rules: {} })
})

test('forms, buttons, states, collections', () => {
  assert.deepEqual(parseNotation('form:checkout').role, { type: 'form', name: 'checkout' })
  assert.deepEqual(parseNotation('button:submit').role, { type: 'submit' })
  assert.deepEqual(parseNotation('button:add:cart').role, { type: 'action', action: 'add', target: 'cart' })
  assert.deepEqual(parseNotation('error:email').role, { type: 'error', field: 'email' })
  assert.deepEqual(parseNotation('state:success').role, { type: 'state', state: 'success' })
  assert.deepEqual(parseNotation('state:empty:cart').role, { type: 'empty', collection: 'cart' })
  assert.deepEqual(parseNotation('list:products').role, { type: 'list', name: 'products' })
})

test('typos get a suggestion', () => {
  assert.match(parseNotation('imput:email').problems[0], /did you mean "input"/)
  assert.match(parseNotation('input:email [requird]').problems[0], /did you mean "required"/)
  assert.match(parseNotation('button:ad:cart').problems[0], /did you mean "add"/)
  assert.match(parseNotation('button:add').problems[0], /needs a target/)
  assert.match(parseNotation('input:age [min=abc]').problems[0], /needs a number/)
})

test('field names become camelCase', () => {
  assert.equal(fieldName('firstName'), 'firstName')
  assert.equal(fieldName('FirstName'), 'firstName')
  assert.equal(fieldName('delivery-city'), 'deliveryCity')
  assert.equal(fieldName("Ім'я"), 'imia')
})
