// Fetches the bytes behind IR asset keys from Figma and names the files.

import { fnv1a, imageExt, sameSvg } from '../core/hash.ts'
import { childNodes, type IRNode, type IRWarning } from '../core/ir.ts'
import { titleOf } from '../core/pages.ts'
import { stripNoopMultiply } from '../core/paint.ts'
import { slugify } from '../core/slug.ts'

export interface Assets {
  paths: Record<string, string> // asset key -> public URL ("/images/hero-1a2b3c4d.png")
  files: Record<string, Uint8Array | string> // zip path -> content
}

// Every asset key used under the roots (pages, overlays), with the first layer that uses it (for naming).
function collectRefs(roots: IRNode[]): Map<string, { id: string; name: string }> {
  const refs = new Map<string, { id: string; name: string }>()
  const add = (key: string, n: IRNode) => {
    if (!refs.has(key)) refs.set(key, { id: n.id, name: n.name })
  }
  const walk = (n: IRNode) => {
    if (n.kind === 'image' || n.kind === 'svg') add(n.asset, n)
    for (const p of n.style.fills ?? []) if (p.type === 'image') add(p.asset, n)
    childNodes(n).forEach(walk)
    // The hover/press look's icons and pictures are in the page too, shown in its place.
    if (n.kind === 'box') for (const s of [n.hover, n.press]) if (s) walk(s.node)
  }
  roots.forEach(walk)
  return refs
}

async function load(key: string): Promise<{ data: Uint8Array | string; ext: string; dir: string }> {
  const sep = key.indexOf(':')
  const kind = key.slice(0, sep)
  const id = key.slice(sep + 1)

  if (kind === 'image') {
    const image = figma.getImageByHash(id)
    if (!image) throw new Error('image not found')
    const data = await image.getBytesAsync()
    return { data, ext: imageExt(data), dir: 'images' }
  }

  const node = await figma.getNodeByIdAsync(id)
  if (!node || !('exportAsync' in node)) throw new Error('layer not found')
  if (kind === 'svg') return { data: stripNoopMultiply(await node.exportAsync({ format: 'SVG_STRING' })), ext: 'svg', dir: 'icons' }
  // 2x so raster renders stay sharp on retina screens. The picture is exactly the layer's box, the
  // size the page gives it: not cut to what a clipping parent shows (the page clips it the same way),
  // and a baked (rotated) layer's shadows reaching past it are cut, not squeezed in.
  return {
    data: await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 2 }, useAbsoluteBounds: true }),
    ext: 'png',
    dir: 'images',
  }
}

export async function fetchAssets(
  roots: IRNode[],
  warnings: IRWarning[],
  onProgress: (done: number, total: number) => void,
): Promise<Assets> {
  const refs = collectRefs(roots)
  const paths: Record<string, string> = {}
  const files: Record<string, Uint8Array | string> = {}
  const byHash = new Map<string, string>()
  const svgs: { data: string; path: string }[] = []

  let done = 0
  for (const [key, ref] of refs) {
    onProgress(done++, refs.size)
    try {
      const { data, ext, dir } = await load(key)
      const hash = fnv1a(data)
      // Same content from different layers -> one file.
      // ponytail: linear scan over the SVGs so far, fine for a site's few dozen icons.
      const existing = byHash.get(hash) ?? (typeof data === 'string' ? svgs.find((s) => sameSvg(s.data, data))?.path : undefined)
      if (existing) {
        paths[key] = existing
        continue
      }
      const path = `/${dir}/${slugify(titleOf(ref.name)) || 'asset'}-${hash}.${ext}`
      files[`public${path}`] = data
      byHash.set(hash, path)
      if (typeof data === 'string') svgs.push({ data, path })
      paths[key] = path
    } catch (e) {
      warnings.push({
        nodeId: ref.id,
        nodeName: ref.name,
        message: `Could not export asset (${e instanceof Error ? e.message : String(e)}).`,
      })
    }
  }
  onProgress(refs.size, refs.size)
  return { paths, files }
}

// Readable stand-in URLs without fetching anything, for the panel's code view: the real names get a content hash.
export function previewPaths(roots: IRNode[]): Record<string, string> {
  const paths: Record<string, string> = {}
  for (const [key, ref] of collectRefs(roots)) {
    const svg = key.startsWith('svg:')
    paths[key] = `/${svg ? 'icons' : 'images'}/${slugify(titleOf(ref.name)) || 'asset'}.${svg ? 'svg' : 'png'}`
  }
  return paths
}
