// Turns the generated Nuxt project into plain JavaScript pieces for the preview runtime (runtime.js):
// TypeScript is stripped with Sucrase, .vue files are split into script and template.
// Nothing is rewritten by hand: the preview runs the same code the zip contains.

import { transform } from 'sucrase'
import { googleFontUrl } from '../../src/core/generate/project.ts'
import { componentName } from '../../src/core/sources.ts'

export interface PreviewComponent {
  name: string // Nuxt auto-import name
  code: string // the <script setup> body as CommonJS
  bindings: string[] // its top-level names, for the template
  props: string[]
  async: boolean // top-level await: needs <Suspense>
  template: string
}

export interface PreviewPayload {
  modules: Record<string, { code?: string; json?: unknown }> // app/**/*.ts as CommonJS, mocks/*.json
  autoImports: Record<string, string> // exported name -> module path (app/composables, app/utils)
  components: Record<string, PreviewComponent> // by path
  pages: Record<string, { path: string; layout: boolean }> // by route
  app: string | null // app/app.vue
  layout: string | null // app/layouts/default.vue
  css: string
  fonts: string[] // stylesheet URLs from nuxt.config.ts
}

// The preview runs in the browser only, as plain functions (no import.meta there).
const toJs = (ts: string) =>
  transform(ts.replace(/import\.meta\.server/g, 'false').replace(/import\.meta\.client/g, 'true'), {
    transforms: ['typescript', 'imports'],
  }).code.replace(/^"use strict";/, '')

// Top-level names a <script setup> declares (the generator writes one declaration per line).
function bindingsOf(script: string): string[] {
  const names: string[] = []
  for (const line of script.split('\n')) {
    const single = /^(?:const|let|var)\s+(\w+)/.exec(line) ?? /^(?:async\s+)?function\s+(\w+)/.exec(line)
    if (single) names.push(single[1])
    const destructured = /^(?:const|let|var)\s+\{([^}]*)\}/.exec(line)
    if (destructured) for (const part of destructured[1].split(',')) names.push(part.split(':').pop()!.trim())
  }
  return names.filter(Boolean)
}

function component(path: string, source: string): PreviewComponent | null {
  const name = componentName(path) ?? path
  const script = /<script setup[^>]*>([\s\S]*?)<\/script>/.exec(source)?.[1] ?? ''
  const start = source.indexOf('<template>')
  const end = source.lastIndexOf('</template>')
  if (start < 0 || end < 0) return null
  // defineProps<{ a: string; b: string }>() has no runtime value once the types are gone: read the names here.
  const propsType = /defineProps<\{([^}]*)\}>\(\)/.exec(script)
  const props = propsType
    ? propsType[1]
        .split(';')
        .map((p) => p.split(/\??:/)[0].trim())
        .filter(Boolean)
    : []
  const body = script.replace(/^.*defineProps<.*$/m, '')
  return {
    name,
    code: toJs(body),
    bindings: bindingsOf(body),
    props,
    async: /\bawait\b/.test(body), // also true for await inside a handler: harmless, every page sits in <Suspense>
    template: source.slice(start + '<template>'.length, end),
  }
}

export function compileProject(files: Record<string, string>): PreviewPayload {
  const payload: PreviewPayload = { modules: {}, autoImports: {}, components: {}, pages: {}, app: null, layout: null, css: '', fonts: [] }
  for (const [path, source] of Object.entries(files)) {
    if (path.endsWith('.json') && path.startsWith('mocks/')) payload.modules[path] = { json: JSON.parse(source) }
    else if (path.startsWith('app/') && path.endsWith('.ts')) {
      payload.modules[path] = { code: toJs(source) }
      if (/^app\/(composables|utils)\//.test(path))
        for (const [, name] of source.matchAll(/^export (?:async )?function (\w+)/gm)) payload.autoImports[name] = path
    } else if (path.startsWith('app/') && path.endsWith('.vue')) {
      const c = component(path, source)
      if (!c) continue
      payload.components[path] = c
      if (path === 'app/app.vue') payload.app = path
      if (path === 'app/layouts/default.vue') payload.layout = path
      const page = /^app\/pages\/(.+)\.vue$/.exec(path)
      if (page) {
        const route = `/${page[1].replace(/(^|\/)index$/, '')}`
        payload.pages[route] = { path, layout: !/layout:\s*false/.test(source) }
      }
    } else if (path === 'app/assets/css/main.css') payload.css = source
    else if (path === 'nuxt.config.ts') payload.fonts = fontUrls(source)
  }
  return payload
}

// The project's Google fonts: the families @nuxt/fonts downloads at build time (the preview has no
// build: they come from Google), then the symbol stylesheets linked as they are.
function fontUrls(config: string): string[] {
  const nums = (list: string) => new Set(list.split(',').map(Number))
  const families = [...config.matchAll(/\{ name: '([^']+)', provider: 'google', weights: \[([^\]]*)\], styles: \[([^\]]*)\]/g)]
  return [
    ...families.map(([, family, weights, styles]) =>
      googleFontUrl({
        family,
        weights: styles.includes('normal') ? nums(weights) : new Set(),
        italicWeights: styles.includes('italic') ? nums(weights) : new Set(),
        uses: 0,
      }),
    ),
    ...[...config.matchAll(/https:\/\/fonts\.googleapis\.com\/css2[^'"]+/g)].map((m) => m[0]),
  ]
}
