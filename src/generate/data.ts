// The data side of the notation: types, services (mocks), composables, useApi; and checks
// that the notation is used consistently. Pure.

import { childNodes, type IRNode, type IRRole, type IRWarning } from '../ir.ts'
import { pascal } from '../slug.ts'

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
export function notationWarnings(roots: IRNode[]): IRWarning[] {
  const out: IRWarning[] = []
  const warn = (n: IRNode, message: string) => out.push({ nodeId: n.id, nodeName: n.name, message })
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

export function dataFiles(roots: IRNode[]): Record<string, string> {
  const files: Record<string, string> = { 'app/composables/useApi.ts': USE_API }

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
      '// Fields with an error text drawn in the design; the others show the browser\'s own message.',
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
