// Which top-level frames become which pages: breakpoint, title, route, home page.

import type { Breakpoint, IRWarning } from './ir.ts'
import { slugify } from './slug.ts'

export interface FrameInfo {
  id: string
  name: string
  width: number
}

export interface PageMeta {
  id: string
  name: string
  title: string
  route: string
  breakpoint: Breakpoint
}

const BREAKPOINT_WORDS: Record<string, Breakpoint> = {
  mobile: 'mobile',
  phone: 'mobile',
  tablet: 'tablet',
  desktop: 'desktop',
  web: 'desktop',
}

const HOME_SLUGS = new Set(['home', 'index', 'main', 'homepage', 'landing', 'golovna'])

export function nameSegments(name: string): string[] {
  return name
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean)
}

// A name Figma gave the layer ("Frame 12", "Group 3"): it says nothing about the layer.
export const isDefaultName = (name: string) =>
  /^(frame|group|rectangle|ellipse|vector|component|instance|section|auto layout)(\s+\d+)?$/i.test(name.trim())

export function titleOf(name: string): string {
  const segments = nameSegments(name)
  return segments[segments.length - 1] ?? name
}

// A name segment like "Mobile" wins; otherwise guess from the frame width.
export function breakpointOf(name: string, width: number): Breakpoint {
  for (const segment of nameSegments(name)) {
    const bp = BREAKPOINT_WORDS[segment.toLowerCase()]
    if (bp) return bp
  }
  return width < 768 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop'
}

// Home = the page of the prototype's flow starting point, else a frame called
// "Home"/"Index"/..., else the first frame. All breakpoints of that page get "/".
export function planPages(frames: FrameInfo[], startIds: string[]): { pages: PageMeta[]; warnings: IRWarning[] } {
  const warnings: IRWarning[] = []
  const titles = frames.map((f) => titleOf(f.name))

  let homeIndex = frames.findIndex((f) => startIds.includes(f.id))
  if (homeIndex < 0) homeIndex = titles.findIndex((t) => HOME_SLUGS.has(slugify(t)))
  if (homeIndex < 0 && frames.length) {
    homeIndex = 0
    warnings.push({
      nodeId: frames[0].id,
      nodeName: frames[0].name,
      message: `No flow starting point or "Home" frame found; using "${titles[0]}" as the home page.`,
      category: 'pages',
    })
  }
  const homeTitle = titles[homeIndex]

  const taken = new Map<Breakpoint, Set<string>>()
  const pages = frames.map((frame, i): PageMeta => {
    const title = titles[i]
    const breakpoint = breakpointOf(frame.name, frame.width)
    const used = taken.get(breakpoint) ?? new Set<string>()
    taken.set(breakpoint, used)

    let route = title === homeTitle ? '/' : `/${slugify(title) || 'page'}`
    if (used.has(route)) {
      const base = route === '/' ? `/${slugify(title) || 'page'}` : route
      let n = 2
      while (used.has(`${base}-${n}`)) n++
      route = `${base}-${n}`
      warnings.push({
        nodeId: frame.id,
        nodeName: frame.name,
        message: `Duplicate page name; route renamed to "${route}".`,
        category: 'pages',
      })
    }
    used.add(route)
    return { id: frame.id, name: frame.name, title, route, breakpoint }
  })

  return { pages, warnings }
}
