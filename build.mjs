// Builds the plugin: src/plugin/code.ts -> dist/code.js (esbuild), ui/ -> dist/ui.html (Vite).
// `--watch` rebuilds both on change.

import { mkdir } from 'node:fs/promises'
import * as esbuild from 'esbuild'
import { build as vite } from 'vite'

const watch = process.argv.includes('--watch')

// Figma's main-thread sandbox lags behind browsers, so transpile down.
const code = {
  entryPoints: ['src/plugin/code.ts'],
  outfile: 'dist/code.js',
  bundle: true,
  target: 'es2017',
  logLevel: 'info',
  minify: !watch,
}

await mkdir('dist', { recursive: true })

if (watch) {
  await (await esbuild.context(code)).watch()
  await vite({ configFile: 'vite.config.ts', build: { watch: {}, minify: false } })
} else {
  await Promise.all([esbuild.build(code), vite({ configFile: 'vite.config.ts', logLevel: 'warn' })])
}
