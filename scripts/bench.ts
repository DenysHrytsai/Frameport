// Dev tool: how closely a generated site matches its Figma design, page by page.
// Usage: node scripts/bench.ts <project-dir> [--port 4173]
//
// The project comes from an export with "Bench" ticked in the plugin: bench/*.png are the frames as
// Figma draws them (bench/manifest.json says which page and width). The site is built and started,
// each page is screenshotted at the frame's width, and the two pictures are compared pixel by pixel.
// Writes bench/report.md and bench/diff-*.png (changed pixels in red) next to the screenshots.

import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import pixelmatch from 'pixelmatch'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'

const [dir, ...rest] = process.argv.slice(2)
if (!dir) {
  console.error('Usage: node scripts/bench.ts <project-dir> [--port 4173]')
  process.exit(1)
}
const port = Number(rest[rest.indexOf('--port') + 1]) || 4173
const benchDir = join(dir, 'bench')
const manifest = JSON.parse(readFileSync(join(benchDir, 'manifest.json'), 'utf8')) as { file: string; route: string; width: number }[]

const run = (cmd: string, args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: dir, stdio: 'inherit', shell: true })
    p.on('exit', (code) => (code ? reject(new Error(`${cmd} ${args.join(' ')} failed`)) : resolve()))
  })

// Build once, then serve the production build (dev mode adds overlays and is slower).
if (!existsSync(join(dir, 'node_modules'))) await run('npm', ['install'])
await run('npx', ['nuxt', 'build'])
const server = spawn('node', ['.output/server/index.mjs'], { cwd: dir, env: { ...process.env, PORT: String(port) } })
const base = `http://localhost:${port}`
for (let i = 0; i < 100; i++) {
  if (
    await fetch(base).then(
      (r) => r.ok,
      () => false,
    )
  )
    break
  await new Promise((r) => setTimeout(r, 200))
}

// Two pictures of different heights: the shorter one is padded, so a page that came out longer or
// shorter than the design counts as different there, not hidden by cropping.
function pad(png: PNG, width: number, height: number): PNG {
  const out = new PNG({ width, height })
  out.data.fill(0)
  PNG.bitblt(png, out, 0, 0, Math.min(png.width, width), Math.min(png.height, height), 0, 0)
  return out
}

const browser = await chromium.launch()
const rows: string[] = []
try {
  for (const shot of manifest) {
    const page = await browser.newPage({ viewport: { width: shot.width, height: 900 }, deviceScaleFactor: 1 })
    await page.goto(base + shot.route, { waitUntil: 'networkidle' })
    await page.evaluate('document.fonts.ready') // (a string: the root tsconfig has no DOM types)
    // A full-page shot doesn't scroll: lazy pictures below the first screen would stay empty.
    await page.evaluate(`Promise.all([...document.images].map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}) }))`)
    const site = PNG.sync.read(await page.screenshot({ fullPage: true, animations: 'disabled' }))
    await page.close()

    const figma = PNG.sync.read(readFileSync(join(benchDir, shot.file)))
    const width = Math.max(site.width, figma.width)
    const height = Math.max(site.height, figma.height)
    const diff = new PNG({ width, height })
    // threshold: how different a pixel's color may be and still count as the same (anti-aliasing).
    const changed = pixelmatch(pad(figma, width, height).data, pad(site, width, height).data, diff.data, width, height, { threshold: 0.1 })
    writeFileSync(join(benchDir, `site-${shot.file}`), PNG.sync.write(site))
    writeFileSync(join(benchDir, `diff-${shot.file}`), PNG.sync.write(diff))

    const match = (100 * (1 - changed / (width * height))).toFixed(1)
    const heights = site.height === figma.height ? `${figma.height}` : `${figma.height} → ${site.height}`
    rows.push(`| ${shot.route} | ${shot.width} | ${heights} | ${match}% | diff-${shot.file} |`)
    console.log(`${shot.route.padEnd(30)} ${String(shot.width).padStart(5)}  ${match.padStart(5)}%`)
  }
} finally {
  await browser.close()
  server.kill()
}

writeFileSync(
  join(benchDir, 'report.md'),
  [
    '# Frameport bench',
    '',
    'Figma frame vs generated page, screenshotted at the frame width (device scale 1).',
    'Match: share of pixels that are the same (pixelmatch, threshold 0.1). Height: Figma → site, when different.',
    '',
    '| Page | Width | Height | Match | Diff |',
    '|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n'),
)
console.log(`\nReport: ${join(benchDir, 'report.md')}`)
