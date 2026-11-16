// Bundles the plugin: src/code.ts -> dist/code.js, src/ui.ts inlined into dist/ui.html
// (Figma accepts the UI only as a single HTML file).
import * as esbuild from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const watch = process.argv.includes('--watch')

const inlineIntoHtml = {
  name: 'inline-into-html',
  setup(build) {
    build.onEnd(async (result) => {
      if (result.errors.length) return
      // Escape "</script" so bundled strings can't close the inline tag early.
      const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
      const html = await readFile('src/ui.html', 'utf8')
      await writeFile('dist/ui.html', html.replace('<!-- ui.js -->', () => `<script>${js}</script>`))
    })
  },
}

const configs = [
  // Figma's main-thread sandbox lags behind browsers, so transpile down.
  { entryPoints: ['src/code.ts'], outfile: 'dist/code.js', bundle: true, target: 'es2017' },
  { entryPoints: ['src/ui.ts'], outfile: 'dist/ui.js', bundle: true, target: 'es2020', write: false, plugins: [inlineIntoHtml] },
].map((c) => ({ ...c, logLevel: 'info', minify: !watch }))

await mkdir('dist', { recursive: true })

if (watch) {
  // ponytail: watches .ts only; edits to src/ui.html need a .ts save or restart.
  for (const c of configs) await (await esbuild.context(c)).watch()
} else {
  await Promise.all(configs.map((c) => esbuild.build(c)))
}
