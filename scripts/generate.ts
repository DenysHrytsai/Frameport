// Dev tool: generate a Nuxt project from an IR file without Figma.
// Usage: node scripts/generate.ts <ir.json> <out-dir>
// Assets aren't available here, so images and icons become grey placeholders.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { generateProject } from '../src/core/generate/index.ts'
import type { IRDocument } from '../src/core/ir.ts'

const [irPath, outDir] = process.argv.slice(2)
if (!irPath || !outDir) {
  console.error('Usage: node scripts/generate.ts <ir.json> <out-dir>')
  process.exit(1)
}

const doc = JSON.parse(readFileSync(irPath, 'utf8')) as IRDocument
const { files, warnings } = generateProject(doc, {}, 'frameport-preview')

for (const [path, content] of Object.entries(files)) {
  const target = join(outDir, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, content)
}
console.log(`${Object.keys(files).length} files written to ${outDir}, ${warnings.length} warnings`)
