export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** 0 before `from`, 1 after `to`, eased in between. */
export function ramp(v: number, from: number, to: number) {
  const t = clamp((v - from) / (to - from))
  return t * t * (3 - 2 * t)
}
