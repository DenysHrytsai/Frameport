// Figma's spring easings (Gentle, Quick, Bouncy, Slow, custom) as CSS: the spring is sampled into a
// linear() curve, so a bouncy one still overshoots. Named in @theme (--ease-bouncy). Pure.

import { childNodes, type IRNode, type IROverlay } from '../ir.ts'

// ponytail: Figma doesn't publish its presets' physics; these are close to how they look.
// Used only when the plugin API gives no easingFunctionSpring for a preset.
export const SPRING_PRESETS: Record<string, [mass: number, stiffness: number, damping: number]> = {
  gentle: [1, 100, 15],
  quick: [1, 300, 20],
  bouncy: [1, 600, 15],
  slow: [1, 80, 20],
}

export const springEasing = ([m, k, c]: number[]) => `spring(${m},${k},${c})`

const parse = (easing: string) => /^spring\(([\d.]+),([\d.]+),([\d.]+)\)$/.exec(easing)?.slice(1).map(Number)

// "spring(1,600,15)" -> "bouncy"; a custom one -> "spring-1-200-12". Null: not a spring.
export function springName(easing: string): string | null {
  const p = parse(easing)
  if (!p) return null
  const preset = Object.entries(SPRING_PRESETS).find(([, v]) => v.every((x, i) => x === p[i]))
  return preset ? preset[0] : `spring-${p.join('-').replace(/\./g, '_')}`
}

// Position (0 -> 1) of a spring let go at rest, at t seconds.
function position(m: number, k: number, c: number, t: number): number {
  const w = Math.sqrt(k / m)
  const z = c / (2 * Math.sqrt(k * m))
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z)
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t))
  }
  if (z === 1) return 1 - Math.exp(-w * t) * (1 + w * t)
  const r1 = -w * (z - Math.sqrt(z * z - 1))
  const r2 = -w * (z + Math.sqrt(z * z - 1))
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1)
}

const STEPS = 30

// The spring over the transition's duration as linear(0, …, 1).
export function springCurve(easing: string, ms: number): string {
  const [m, k, c] = parse(easing)!
  const points = Array.from({ length: STEPS - 1 }, (_, i) => Math.round(position(m, k, c, ((i + 1) / STEPS) * (ms / 1000)) * 1000) / 1000)
  return `linear(0, ${points.join(', ')}, 1)`
}

// @theme entries for the springs the design uses, each over the first duration it comes with.
export function springTheme(roots: IRNode[], overlays: IROverlay[]): [string, string][] {
  const found = new Map<string, string>()
  const use = (easing: string | undefined, ms: number | undefined) => {
    const name = easing && springName(easing)
    if (name && ms && !found.has(name)) found.set(name, springCurve(easing, ms))
  }
  const walk = (n: IRNode) => {
    if (n.kind === 'box')
      for (const s of [n.hover, n.press]) {
        if (!s) continue
        use(s.easing, s.duration)
        walk(s.node)
      }
    childNodes(n).forEach(walk)
  }
  roots.forEach(walk)
  for (const o of overlays) use(o.animation?.easing, o.animation?.duration)
  return [...found]
}
