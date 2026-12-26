// The preview iframe's page: Vue (with its template compiler), the Tailwind browser build and the runtime,
// all inline, since the plugin has no server to load them from. Kept out of the .vue file because a
// closing script tag in an SFC's <script> ends the block.
import tailwind from '@tailwindcss/browser?raw'
import vue from 'vue/dist/vue.global.prod.js?raw'
import runtime from './runtime.js?raw'

const END = '</' + 'script>'
// "</script" inside the inlined code would end the tag early.
const inline = (code: string) => `<script>${code.replace(/<\/script/gi, '<\\/script')}${END}`

// A function, because the site also loads this file on its server, where `vue` is the real module and not text.
export const srcdoc = () =>
  `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>html{scrollbar-width:none}</style></head><body><div id="app"></div>${inline(vue)}${inline(tailwind)}${inline(runtime)}</body></html>`
