// Dev tool: how closely a generated site matches its Figma design, page by page.
// Usage: node scripts/bench.ts <project-dir> [--port 4173] [--site <url|folder>] [--name anima] [--map /about=about.html]
//
// The project comes from an export with "Bench" ticked in the plugin: bench/*.png are the frames as
// Figma draws them (bench/manifest.json says which page and width). The site is built and started,
// each page is screenshotted at the frame's width, and the two pictures are compared pixel by pixel.
// Writes bench/report.md and bench/diff-*.png (changed pixels in red) next to the screenshots.
//
// --site compares another tool's site with the same Figma pictures: a URL (Figma Sites, a preview link)
// or a folder of built files (Anima, Locofy; a React app after its build), served as it is. Pages are
// found at the same route, else route.html; --map names a page that is elsewhere. The files get the
// site's name (--name, else the host or folder name): bench/report-anima.md, bench/anima-*.png.

import { spawn } from 'node:child_process'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename, extname, join, resolve } from 'node:path'
import pixelmatch from 'pixelmatch'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'

const [dir, ...rest] = process.argv.slice(2)
if (!dir) {
  console.error('Usage: node scripts/bench.ts <project-dir> [--port 4173] [--site <url|folder>] [--name anima] [--map /about=about.html]')
  process.exit(1)
}
const flag = (name: string) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined)
const port = Number(flag('--port')) || 4173
const other = flag('--site')
const isUrl = !!other && /^https?:\/\//.test(other)
const name = other ? (flag('--name') ?? (isUrl ? new URL(other).hostname.split('.')[0] : basename(resolve(other)))) : undefined
const map = new Map(rest.flatMap((a, i) => (rest[i - 1] === '--map' ? [a.split('=') as [string, string]] : [])))
const benchDir = join(dir, 'bench')
const manifest = JSON.parse(readFileSync(join(benchDir, 'manifest.json'), 'utf8')) as { file: string; route: string; width: number }[]

const run = (cmd: string, args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: dir, stdio: 'inherit', shell: true })
    p.on('exit', (code) => (code ? reject(new Error(`${cmd} ${args.join(' ')} failed`)) : resolve()))
  })

// Another tool's built files, served as they are.
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}
function serveFolder(root: string) {
  const isFile = (f: string) => existsSync(f) && statSync(f).isFile()
  return createServer((req, res) => {
    const path = join(root, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname))
    const file = [path, `${path}.html`, join(path, 'index.html')].find(isFile)
    if (!file) return res.writeHead(404).end()
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' }).end(readFileSync(file))
  }).listen(port)
}

let stop = () => {}
let base = `http://localhost:${port}`
if (isUrl) base = other!.replace(/\/$/, '')
else if (other) {
  const server = serveFolder(resolve(other))
  stop = () => server.close()
} else {
  // Build once, then serve the production build (dev mode adds overlays and is slower).
  if (!existsSync(join(dir, 'node_modules'))) await run('npm', ['install'])
  await run('npx', ['nuxt', 'build'])
  const server = spawn('node', ['.output/server/index.mjs'], { cwd: dir, env: { ...process.env, PORT: String(port) } })
  stop = () => server.kill()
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
}
const prefix = name ? `${name}-` : 'site-'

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
    // A page another tool put elsewhere: --map, else the route with .html.
    const route = map.get(shot.route) ?? shot.route
    const at = (r: string) => `${base}/${r.replace(/^\//, '')}`
    let res = await page.goto(at(route), { waitUntil: 'networkidle' })
    if (res?.status() === 404 && !map.has(shot.route))
      res = await page.goto(at(`${route === '/' ? '/index' : route}.html`), { waitUntil: 'networkidle' })
    if (!res?.ok()) console.warn(`${shot.route}: ${res?.status() ?? 'no response'} at ${page.url()}`)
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
    writeFileSync(join(benchDir, `${prefix}${shot.file}`), PNG.sync.write(site))
    writeFileSync(join(benchDir, `diff-${name ? prefix : ''}${shot.file}`), PNG.sync.write(diff))

    const match = (100 * (1 - changed / (width * height))).toFixed(1)
    const heights = site.height === figma.height ? `${figma.height}` : `${figma.height} → ${site.height}`
    rows.push(`| ${shot.route} | ${shot.width} | ${heights} | ${match}% | diff-${name ? prefix : ''}${shot.file} |`)
    console.log(`${shot.route.padEnd(30)} ${String(shot.width).padStart(5)}  ${match.padStart(5)}%`)
  }
} finally {
  await browser.close()
  stop()
}

const report = join(benchDir, name ? `report-${name}.md` : 'report.md')
writeFileSync(
  report,
  [
    `# Frameport bench${name ? ` — ${name} (${other})` : ''}`,
    '',
    'Figma frame vs the page, screenshotted at the frame width (device scale 1).',
    'Match: share of pixels that are the same (pixelmatch, threshold 0.1). Height: Figma → site, when different.',
    '',
    '| Page | Width | Height | Match | Diff |',
    '|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n'),
)
console.log(`\nReport: ${report}`)
