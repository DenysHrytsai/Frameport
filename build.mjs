// Builds the plugin: src/plugin/code.ts -> dist/code.js (esbuild), ui/ -> dist/ui.html (Vite).
// Also packs the plugin into site/public/frameport.zip, the download on the site's Install page.
// `--watch` rebuilds both on change, without the zip.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import * as esbuild from 'esbuild'
import JSZip from 'jszip'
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
  await vite({ configFile: 'vite.config.ts', mode: 'development', build: { watch: {}, minify: false } })
} else {
  await Promise.all([esbuild.build(code), vite({ configFile: 'vite.config.ts', logLevel: 'warn' })])
  const zip = new JSZip()
  for (const file of ['manifest.json', 'dist/code.js', 'dist/ui.html', 'LICENSE']) zip.file(file, await readFile(file))
  await writeFile('site/public/frameport.zip', await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }))
}
