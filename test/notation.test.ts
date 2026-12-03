import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fieldName, parseNotation } from '../src/core/notation.ts'

test('plain layer names are not notation', () => {
  for (const name of ['Product / Name', "Field / Ім'я", 'Step 1: Contacts', 'Note: draft', 'Label', 'form:checkout']) {
    assert.deepEqual(parseNotation(name), { problems: [] }, name)
  }
})

test('fields take an input type only', () => {
  assert.deepEqual(parseNotation('input:firstName').role, { type: 'field', control: 'input', name: 'firstName' })
  assert.deepEqual(parseNotation('Input:Email [ email ]').role, { type: 'field', control: 'input', name: 'email', inputType: 'email' })
  assert.deepEqual(parseNotation('textarea:comment').role, { type: 'field', control: 'textarea', name: 'comment' })
})

test('scroll targets keep their spaces', () => {
  assert.deepEqual(parseNotation('scroll:How it Works').role, { type: 'scroll', target: 'How it Works' })
})

test('typos get a suggestion', () => {
  assert.match(parseNotation('imput:email').problems[0], /did you mean "input"/)
  assert.match(parseNotation('input:email [emial]').problems[0], /did you mean "email"/)
})

test('field names become camelCase', () => {
  assert.equal(fieldName('firstName'), 'firstName')
  assert.equal(fieldName('FirstName'), 'firstName')
  assert.equal(fieldName('delivery-city'), 'deliveryCity')
  assert.equal(fieldName("Ім'я"), 'imia')
})

test('validation rules (older notation) are left out without a warning', () => {
  assert.deepEqual(parseNotation('input:phone [required, tel]'), {
    role: { type: 'field', control: 'input', name: 'phone', inputType: 'tel' },
    problems: [],
  })
  assert.deepEqual(parseNotation('input:name [required, min=2]').problems, [])
})
