import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateProject } from '../src/core/generate/index.ts'
import type { IRBox, IRDocument, IRNode, IRRole, IRText } from '../src/core/ir.ts'
import { parseNotation } from '../src/core/notation.ts'

let ids = 0
const role = (name: string): IRRole | undefined => parseNotation(name).role

const text = (content: string, name = content, color = '#626262'): IRText => ({
  kind: 'text',
  id: `t${ids++}`,
  name,
  x: 0,
  y: 0,
  width: 200,
  height: 20,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  style: {},
  align: 'left',
  role: role(name),
  spans: [
    {
      text: content,
      style: { family: 'Inter', weight: 400, italic: false, size: 16, lineHeight: 'auto', letterSpacing: { unit: '%', value: 0 }, color },
    },
  ],
})

const box = (name: string, children: IRNode[], over: Partial<IRBox> = {}): IRBox => ({
  kind: 'box',
  id: `b${ids++}`,
  name,
  x: 0,
  y: 0,
  width: 400,
  height: 56,
  sizing: { h: 'fixed', v: 'hug' },
  absolute: false,
  role: role(name),
  children,
  style: { border: { color: '#d7d7d2', width: 1, align: 'inside', dashed: false } },
  layout: { direction: 'row', gap: 12, wrap: false, padding: [16, 16, 16, 16], justify: 'start', align: 'center' },
  ...over,
})

const marker = (): IRBox =>
  box('Box', [], {
    width: 20,
    height: 20,
    layout: undefined,
    style: { border: { color: '#080808', width: 1, align: 'inside', dashed: false } },
  })

function checkout(): IRDocument {
  const form = box(
    'form:checkout',
    [
      text("Ім'я", 'Label', '#080808'),
      box('input:firstName [required, min=2]', [text("Твоє ім'я", 'Placeholder')]),
      text("Вкажи ім'я", 'error:firstName', '#dc2626'),
      box('input:email [required, email]', [text('name@example.com', 'Placeholder')]),
      box("select:delivery [required, options=Нова пошта|Кур'єр]", [text('Обрати спосіб', 'Placeholder')]),
      box('textarea:comment', [text('Побажання', 'Placeholder')], { height: 104 }),
      box('radio:payment', [box('Card', [marker(), text('Карткою')]), box('Cash', [marker(), text('Готівкою')])]),
      box('checkbox:agree [required]', [marker(), text('Погоджуюсь з офертою')]),
      { ...box('button:submit', [text('Підтвердити', 'Label', '#ffffff')]), link: { type: 'page', route: '/order-confirmation' } },
      box('state:error', [text('Щось пішло не так')]),
    ],
    { layout: { direction: 'col', gap: 16, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' } },
  )

  const root: IRBox = {
    ...box('Page', [text('Оформлення', 'Heading', '#080808'), form]),
    layout: { direction: 'col', gap: 0, wrap: false, padding: [0, 0, 0, 0], justify: 'start', align: 'start' },
    width: 1440,
    height: 900,
  }
  return { pages: [{ id: 'p', name: 'Checkout', title: 'Checkout', route: '/', breakpoint: 'desktop', root }], warnings: [] }
}

const all = (files: Record<string, string>) =>
  Object.entries(files)
    .filter(([p]) => p.endsWith('.vue'))
    .map(([, v]) => v)
    .join('\n')

test('form markup: fields bound to the form composable, native rules, placeholders', () => {
  const { files, warnings } = generateProject(checkout(), {}, 'shop')
  const vue = all(files)

  assert.match(vue, /<form novalidate @submit.prevent="onSubmitCheckout\(\$event\)"/)
  assert.match(vue, /const checkout = useCheckoutForm\(\)/)
  assert.match(
    vue,
    /const onSubmitCheckout = async \(event: Event\) => \{ if \(await checkout.submit\(event\)\) await navigateTo\('\/order-confirmation'\) \}/,
  )

  assert.match(
    vue,
    /<input type="text" name="firstName" required minlength="2" placeholder="Твоє ім'я" aria-label="Твоє ім'я" v-model="checkout.data.firstName" @input="checkout.errors.firstName = false"/,
  )
  assert.match(vue, /<input type="email" name="email" required /)
  assert.match(vue, /placeholder:text-\[#626262\]/)
  assert.match(vue, /<select [^>]*name="delivery" required[^>]*v-model="checkout.data.delivery"/)
  assert.match(vue, /<option value="" disabled>Обрати спосіб<\/option>\s*<option>Нова пошта<\/option>\s*<option>Кур'єр<\/option>/)
  assert.match(vue, /<textarea [^>]*name="comment"[^>]*v-model="checkout.data.comment"/)

  // The field box shows the error state, as a ring inside the box (frames around fields often clip).
  assert.match(vue, /:class="\{ 'outline-2 -outline-offset-2 outline-\[#dc2626\]': checkout.errors.firstName \}"/)
  assert.match(vue, /focus-within:-outline-offset-2/)
  assert.match(vue, /<p v-if="checkout.errors.firstName"[^>]*>Вкажи ім'я<\/p>/)
  assert.match(vue, /v-if="checkout.status === 'error'"/)

  // Submit: a real submit button; its prototype link is the success route, not a link.
  assert.match(vue, /<button type="submit" :disabled="checkout.status === 'sending'"/)
  assert.ok(!/to="\/order-confirmation"/.test(vue))

  assert.deepEqual(warnings, [])
})

test('checkbox and radio: label rows, hidden native input, marker fills when checked', () => {
  const vue = all(generateProject(checkout(), {}, 'shop').files)
  assert.match(
    vue,
    /<label [^>]*cursor-pointer[^>]*>\s*<input type="checkbox" name="agree" required v-model="checkout.data.agree" @change="checkout.errors.agree = false" class="peer sr-only" \/>\s*<span [^>]*peer-checked:bg-\[#080808\]/,
  )
  assert.match(vue, /role="radiogroup"/)
  assert.match(vue, /<input type="radio" name="payment" value="Карткою" v-model="checkout.data.payment"/)
  assert.match(vue, /<input type="radio" name="payment" value="Готівкою"/)
})

test('form data files: type, mock service, composable, useApi', () => {
  const { files } = generateProject(checkout(), {}, 'shop')

  assert.equal(
    files['app/types/checkout.ts'],
    [
      '// Data of the "checkout" form.',
      'export interface Checkout {',
      '  firstName: string',
      '  email: string',
      '  delivery: string',
      '  comment: string',
      '  payment: string',
      '  agree: boolean',
      '}',
      '',
    ].join('\n'),
  )
  assert.match(files['app/services/checkout.ts'], /export async function submitCheckout\(data: Checkout\): Promise<void>/)
  assert.match(files['app/services/checkout.ts'], /TODO: replace with useApi\('\/checkout'/)
  const composable = files['app/composables/useCheckoutForm.ts']
  assert.match(composable, /const CUSTOM_ERRORS: string\[\] = \['firstName'\]/)
  assert.match(composable, /agree: false,/)
  assert.match(composable, /return reactive\(\{ data, errors, status, submit \}\)/)
  assert.match(files['app/composables/useApi.ts'], /baseURL: String\(apiBase\)/)
  assert.match(files['nuxt.config.ts'], /runtimeConfig: \{ public: \{ apiBase: '' \} \}/)
})

test('notation mistakes become warnings', () => {
  const doc = checkout()
  const root = doc.pages[0].root
  const form = root.children[1] as IRBox
  form.children = form.children.filter((c) => c.role?.type !== 'submit') // no submit button
  form.children.push(box('input:email', [text('x', 'Placeholder')])) // duplicate field
  form.children.push(text('Bad', 'error:phone')) // error without a field
  root.children.push(box('input:stray', [text('y', 'Placeholder')])) // outside the form

  const messages = generateProject(doc, {}, 'shop').warnings.map((w) => w.message)
  assert.ok(
    messages.some((m) => /has no button:submit/.test(m)),
    messages.join('\n'),
  )
  assert.ok(messages.some((m) => /Duplicate field "email"/.test(m)))
  assert.ok(messages.some((m) => /error:phone has no matching field/.test(m)))
  assert.ok(messages.some((m) => /outside any form/.test(m)))
})
