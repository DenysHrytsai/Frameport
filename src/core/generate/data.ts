// The data side of the notation: types, services (mocks), composables, useApi; and checks
// that the notation is used consistently. Pure.

import { childNodes, type IRNode, type IRRole, type IRWarning } from '../ir.ts'
import { pascal } from '../slug.ts'
import { type DataSpec, listSpec } from './lists.ts'

// Lists, collections and searches used anywhere in the design.
export function collectData(roots: IRNode[], assets: Record<string, string>): DataSpec {
  const spec: DataSpec = { lists: new Map(), collections: new Set(), searches: new Set() }
  const lists: IRNode[] = []
  const walk = (n: IRNode) => {
    const r = n.role
    if (r?.type === 'action' && r.action !== 'prev' && r.action !== 'next') spec.collections.add(r.target)
    if (r?.type === 'count' || r?.type === 'total') spec.collections.add(r.name)
    if (r?.type === 'empty') spec.collections.add(r.collection)
    if (r?.type === 'search') spec.searches.add(r.name)
    if (r?.type === 'list') lists.push(n)
    childNodes(n).forEach(walk)
  }
  roots.forEach(walk)
  // A list named like a collection shows the collection; the rest come from mock data.
  // The same list on several pages (desktop + mobile) keeps the first one's data.
  for (const n of lists) {
    const name = (n.role as { name: string }).name
    if (n.kind === 'box' && n.children.length && !spec.collections.has(name) && !spec.lists.has(name)) {
      spec.lists.set(name, listSpec(n, name, assets))
    }
  }
  return spec
}

type FieldRole = Extract<IRRole, { type: 'field' }>

interface FormSpec {
  name: string
  typeName: string
  fields: Map<string, FieldRole> // radio options share one field
  customErrors: Set<string> // fields with an error text drawn in the design
}

function walkForms(roots: IRNode[], visit: (n: IRNode, form: IRNode | null) => void) {
  const walk = (n: IRNode, form: IRNode | null) => {
    visit(n, form)
    const inner = n.role?.type === 'form' ? n : form
    childNodes(n).forEach((c) => walk(c, inner))
  }
  roots.forEach((r) => walk(r, null))
}

export function collectForms(roots: IRNode[]): Map<string, FormSpec> {
  const forms = new Map<string, FormSpec>()
  const spec = (form: IRNode) => {
    const name = (form.role as { name: string }).name
    const s = forms.get(name) ?? { name, typeName: pascal(name, 'Form'), fields: new Map(), customErrors: new Set() }
    forms.set(name, s)
    return s
  }
  walkForms(roots, (n, form) => {
    if (n.role?.type === 'form') spec(n)
    if (!form) return
    if (n.role?.type === 'field') spec(form).fields.set(n.role.name, n.role)
    if (n.role?.type === 'error') spec(form).customErrors.add(n.role.field)
  })
  return forms
}

// Notation that can't work as drawn: reported in FRAMEPORT_WARNINGS.md.
export function notationWarnings(roots: IRNode[], data?: DataSpec): IRWarning[] {
  const out: IRWarning[] = []
  const warn = (n: IRNode, message: string) => out.push({ nodeId: n.id, nodeName: n.name, message, category: 'notation' })
  if (data) dataWarnings(roots, warn)
  const formParts = new Set(['field', 'error', 'submit', 'state'])
  const seen = new Map<IRNode, { fields: Map<string, string>; errors: IRNode[]; submit: boolean }>()

  walkForms(roots, (n, form) => {
    const r = n.role
    if (!r) return
    if (r.type === 'form') {
      if (form) warn(n, 'A form inside another form is not allowed; it is rendered as part of the outer one.')
      seen.set(n, { fields: new Map(), errors: [], submit: false })
      return
    }
    if (!formParts.has(r.type)) return
    if (!form) {
      warn(n, `"${n.name}" is outside any form:… layer, so it does nothing. Wrap the fields and the button in a frame named form:<name>.`)
      return
    }
    const f = seen.get(form)!
    if (r.type === 'submit') f.submit = true
    if (r.type === 'error') f.errors.push(n)
    if (r.type === 'field') {
      const prev = f.fields.get(r.name)
      if (prev && !(r.control === 'radio' && prev === 'radio')) {
        warn(n, `Duplicate field "${r.name}" in form "${(form.role as { name: string }).name}".`)
      }
      f.fields.set(r.name, r.control)
    }
  })

  for (const [form, f] of seen) {
    const name = (form.role as { name: string }).name
    if (!f.submit) warn(form, `Form "${name}" has no button:submit, so it can't be sent.`)
    for (const e of f.errors) {
      const field = (e.role as { field: string }).field
      if (!f.fields.has(field)) warn(e, `error:${field} has no matching field in form "${name}".`)
    }
  }
  return out
}

function dataWarnings(roots: IRNode[], warn: (n: IRNode, message: string) => void) {
  const added = new Set<string>()
  const carousels = new Set<string>()
  const lists = new Set<string>()
  const uses: { n: IRNode; kind: 'collection' | 'carousel' | 'search'; name: string }[] = []

  const walk = (n: IRNode, inItem: boolean) => {
    const r = n.role
    if (r?.type === 'list') {
      lists.add(r.name)
      if (n.kind !== 'box' || !n.children.length) warn(n, `list:${r.name} has no items; draw at least one inside it.`)
    }
    if (r?.type === 'carousel') carousels.add(r.name)
    if (r?.type === 'search') uses.push({ n, kind: 'search', name: r.name })
    if (r?.type === 'count' || r?.type === 'total') uses.push({ n, kind: 'collection', name: r.name })
    if (r?.type === 'action') {
      if (r.action === 'prev' || r.action === 'next') uses.push({ n, kind: 'carousel', name: r.target })
      else {
        if (r.action === 'add') added.add(r.target)
        if (!inItem)
          warn(n, `button:${r.action}:${r.target} doesn't know which item to use: put it inside a list:… item or an item:… block.`)
      }
    }
    // Children of a list are its items; an item:… block is one item.
    childNodes(n).forEach((c) => walk(c, inItem || r?.type === 'item' || r?.type === 'list'))
  }
  roots.forEach((root) => walk(root, false))

  for (const u of uses) {
    if (u.kind === 'collection' && !added.has(u.name)) warn(u.n, `Nothing adds to "${u.name}": use button:add:${u.name} somewhere.`)
    if (u.kind === 'carousel' && !carousels.has(u.name)) warn(u.n, `There is no carousel:${u.name} for this button.`)
    if (u.kind === 'search' && !lists.has(u.name)) warn(u.n, `There is no list:${u.name} for this search to filter.`)
  }
}

// ---------- files ----------

function tsType(f: FieldRole): string {
  if (f.control === 'checkbox') return 'boolean'
  if (f.rules.type === 'number') return 'number | null'
  if (f.rules.type === 'file') return 'File | null'
  return 'string'
}

function initial(f: FieldRole): string {
  if (f.control === 'checkbox') return 'false'
  if (f.rules.type === 'number' || f.rules.type === 'file') return 'null'
  return "''"
}

const USE_API = `// All requests go through here: the base URL comes from runtimeConfig.public.apiBase
// (set NUXT_PUBLIC_API_BASE in .env).
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export function useApi<T>(path: string, options: { method?: Method; body?: Record<string, unknown>; query?: Record<string, string> } = {}) {
  const { apiBase } = useRuntimeConfig().public
  return $fetch<T>(path, { baseURL: String(apiBase), ...options })
}
`

const USE_COLLECTION = `// A list the visitor fills in (cart, favorites, compare…), shared across the app and kept in
// localStorage. Items are told apart by \`key\`.
export interface CollectionItem {
  key: string
  quantity: number
  [field: string]: string | number
}

const STORAGE = 'frameport:'

export function useCollection(name: string) {
  const items = useState<CollectionItem[]>(\`collection:\${name}\`, () => [])
  const loaded = useState(\`collection:\${name}:loaded\`, () => false)

  // localStorage exists only in the browser: read it after hydration, so the server
  // and the first client render agree.
  onMounted(() => {
    if (loaded.value) return
    loaded.value = true
    try {
      items.value = JSON.parse(localStorage.getItem(STORAGE + name) ?? '[]')
    } catch {
      items.value = []
    }
  })
  const save = () => localStorage.setItem(STORAGE + name, JSON.stringify(items.value))
  const find = (key: string) => items.value.find((i) => i.key === key)

  function add(item: Record<string, string | number> & { key: string }) {
    const found = find(item.key)
    if (found) found.quantity++
    else items.value.push({ ...item, quantity: 1 })
    save()
  }
  function remove(key: string) {
    items.value = items.value.filter((i) => i.key !== key)
    save()
  }
  function inc(key: string) {
    const found = find(key)
    if (found) found.quantity++
    save()
  }
  function dec(key: string) {
    const found = find(key)
    if (found && found.quantity > 1) found.quantity--
    else if (found) items.value = items.value.filter((i) => i.key !== key)
    save()
  }

  const count = computed(() => items.value.reduce((sum, i) => sum + i.quantity, 0))
  const total = computed(() => items.value.reduce((sum, i) => sum + parseAmount(i.price) * i.quantity, 0))
  return reactive({ items, count, total, add, remove, inc, dec })
}

// "1 800,50 грн" -> 1800.5
export function parseAmount(value: unknown): number {
  const m = /-?\\d[\\d\\s]*(?:[.,]\\d+)?/.exec(String(value ?? ''))
  return m ? Number(m[0].replace(/\\s/g, '').replace(',', '.')) : 0
}

// 1800 -> "1 800": same output on the server and in every browser (no locale involved).
export function formatAmount(value: number): string {
  const [int, frac] = (Math.round(value * 100) / 100).toString().split('.')
  return int.replace(/\\B(?=(\\d{3})+(?!\\d))/g, '\\u00a0') + (frac ? \`,\${frac}\` : '')
}
`

export function dataFiles(roots: IRNode[], spec: DataSpec): Record<string, string> {
  const files: Record<string, string> = { 'app/composables/useApi.ts': USE_API }
  if (spec.collections.size) files['app/composables/useCollection.ts'] = USE_COLLECTION

  for (const list of spec.lists.values()) {
    const T = list.typeName
    files[`app/types/${list.name}.ts`] = [
      `// One item of the "${list.name}" list.`,
      `export interface ${T} {`,
      ...list.keys.map((k) => `  ${k}: string`),
      '}',
      '',
    ].join('\n')
    files[`mocks/${list.name}.json`] = `${JSON.stringify(list.rows, null, 2)}\n`
    files[`app/services/${list.name}.ts`] = [
      `import type { ${T} } from '~/types/${list.name}'`,
      `import mock from '~~/mocks/${list.name}.json'`,
      '',
      '// Mock: the items drawn in the design.',
      `// TODO: replace with useApi<${T}[]>('/${list.name}')`,
      `export async function ${list.getter}(): Promise<${T}[]> {`,
      '  return mock',
      '}',
      '',
    ].join('\n')
  }

  for (const f of collectForms(roots).values()) {
    const fields = [...f.fields.values()]
    const T = f.typeName
    const file = f.name

    files[`app/types/${file}.ts`] = [
      `// Data of the "${f.name}" form.`,
      `export interface ${T} {`,
      ...fields.map((x) => `  ${x.name}: ${tsType(x)}`),
      '}',
      '',
    ].join('\n')

    files[`app/services/${file}.ts`] = [
      `import type { ${T} } from '~/types/${file}'`,
      '',
      '// Mock: waits a little and logs the data.',
      `// TODO: replace with useApi('/${file}', { method: 'POST', body: { ...data } })`,
      `export async function submit${T}(data: ${T}): Promise<void> {`,
      '  await new Promise((resolve) => setTimeout(resolve, 600))',
      `  console.info('[mock] submit${T}', data)`,
      '}',
      '',
    ].join('\n')

    files[`app/composables/use${T}Form.ts`] = [
      `import type { ${T} } from '~/types/${file}'`,
      `import { submit${T} } from '~/services/${file}'`,
      '',
      "// Fields with an error text drawn in the design; the others show the browser's own message.",
      `const CUSTOM_ERRORS: string[] = [${[...f.customErrors].map((x) => `'${x}'`).join(', ')}]`,
      '',
      `export function use${T}Form() {`,
      `  const data = reactive<${T}>({`,
      ...fields.map((x) => `    ${x.name}: ${initial(x)},`),
      '  })',
      '  const errors = reactive<Record<string, boolean>>({})',
      "  const status = ref<'idle' | 'sending' | 'success' | 'error'>('idle')",
      '',
      '  // Validation uses the native rules on the inputs (required, type, minlength…).',
      '  async function submit(event: Event): Promise<boolean> {',
      '    const form = event.target as HTMLFormElement',
      '    for (const el of Array.from(form.elements) as HTMLInputElement[]) {',
      '      if (el.name) errors[el.name] = !el.checkValidity()',
      '    }',
      '    if (!form.checkValidity()) {',
      '      if (Object.keys(errors).some((name) => errors[name] && !CUSTOM_ERRORS.includes(name))) form.reportValidity()',
      '      return false',
      '    }',
      "    status.value = 'sending'",
      '    try {',
      `      await submit${T}({ ...data })`,
      "      status.value = 'success'",
      '      return true',
      '    } catch {',
      "      status.value = 'error'",
      '      return false',
      '    }',
      '  }',
      '',
      '  return reactive({ data, errors, status, submit })',
      '}',
      '',
    ].join('\n')
  }
  return files
}
