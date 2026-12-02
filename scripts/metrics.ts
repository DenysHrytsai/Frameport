// Dev tool: how much a generated project reads like hand-written code. Counts what a reviewer would
// fix by hand: hard-coded values instead of tokens, long class lists, copy-pasted markup, big files.
// Usage: node scripts/metrics.ts <project-dir> [<project-dir>…]
// Compare a project before and after a generator change: lower is better.

import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const dirs = process.argv.slice(2)
if (!dirs.length) {
  console.error('Usage: node scripts/metrics.ts <project-dir> [<project-dir>…]')
  process.exit(1)
}

const WINDOW = 6 // lines: a repeated run this long is copy-paste, not a coincidence

function vueFiles(dir: string): string[] {
  return readdirSync(join(dir, 'app'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.vue'))
    .map((f) => readFileSync(join(dir, 'app', f), 'utf8'))
}

function measure(dir: string) {
  const files = vueFiles(dir)
  const templates = files.map((f) => /<template>([\s\S]*)<\/template>/.exec(f)?.[1] ?? '')
  const lines = templates.flatMap((t) =>
    t
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
  )
  const elements = templates.flatMap((t) => [...t.matchAll(/<([a-zA-Z][\w-]*)[\s>/]/g)])
  const classLists = templates.flatMap((t) => [...t.matchAll(/(?<![:\w-])class="([^"]*)"/g)].map((m) => m[1].split(/\s+/).filter(Boolean)))
  const classes = classLists.flat()
  const arbitrary = classes.filter((c) => c.includes('['))

  // Copy-paste: every WINDOW-line run of a template seen more than once, across all files.
  const seen = new Map<string, number>()
  for (const t of templates) {
    const ls = t
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    for (let i = 0; i + WINDOW <= ls.length; i++) {
      const key = ls.slice(i, i + WINDOW).join('\n')
      seen.set(key, (seen.get(key) ?? 0) + 1)
    }
  }
  const repeatedRuns = [...seen.values()].filter((n) => n > 1).reduce((a, n) => a + n, 0)

  const round = (n: number) => Math.round(n * 10) / 10
  const perFile = templates.map((t) => t.split('\n').filter((l) => l.trim()).length)
  return {
    'Vue files': files.length,
    'Template lines': lines.length,
    'Lines per file (avg)': round(lines.length / files.length),
    'Lines per file (max)': Math.max(...perFile),
    Elements: elements.length,
    'Classes per element': round(classes.length / Math.max(1, classLists.length)),
    'Arbitrary values, %': round((arbitrary.length / Math.max(1, classes.length)) * 100),
    'Distinct arbitrary values': new Set(arbitrary.map((c) => c.slice(c.indexOf('[')))).size,
    'Copy-pasted runs': repeatedRuns,
  }
}

const results = dirs.map(measure)
const keys = Object.keys(results[0]) as (keyof (typeof results)[0])[]
console.log(`| Metric | ${dirs.map((d) => basename(d)).join(' | ')} |`)
console.log(`|---|${dirs.map(() => '---:').join('|')}|`)
for (const k of keys) console.log(`| ${k} | ${results.map((r) => r[k]).join(' | ')} |`)
