// Pure color/gradient math, kept apart from extract.ts so it can be tested in Node.

const hex2 = (v: number) =>
  Math.round(Math.min(1, Math.max(0, v)) * 255)
    .toString(16)
    .padStart(2, '0')

// Figma colors are 0..1 floats. Returns "#rrggbb", or "#rrggbbaa" when not opaque.
export function toHex(c: { r: number; g: number; b: number }, alpha = 1): string {
  const a = hex2(alpha)
  return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${a === 'ff' ? '' : a}`
}

// Figma's gradientTransform maps the node's unit square into gradient space, where the
// gradient runs from (0, 0.5) to (1, 0.5). Invert it to get that line in the node, then
// convert to a CSS angle (0deg = to top, 90deg = to right).
// ponytail: stop positions are kept as-is, exact only when the line spans the CSS gradient line.
export function gradientAngle(t: Transform | number[][], width: number, height: number): number {
  const inv = inverse(t)
  const p0 = inv(0, 0.5)
  const p1 = inv(1, 0.5)
  const dx = (p1.x - p0.x) * width
  const dy = (p1.y - p0.y) * height
  return Math.round(((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360)
}

// A point of gradient space back in the node's unit square.
function inverse(t: Transform | number[][]) {
  const [[a, b, c], [d, e, f]] = t
  const det = a * e - b * d
  return (u: number, v: number) => ({
    x: (e * (u - c) - b * (v - f)) / det,
    y: (-d * (u - c) + a * (v - f)) / det,
  })
}

// A radial gradient is the circle around (0.5, 0.5) of radius 0.5 in gradient space: back in the
// node it's an ellipse. Its center and radii as fractions of the node's width and height, for CSS
// radial-gradient(rx ry at x y).
// ponytail: CSS can't turn the ellipse, so a rotated one takes its radii's lengths (exact for circles).
export function radialGeometry(t: Transform | number[][], width: number, height: number) {
  const inv = inverse(t)
  const c = inv(0.5, 0.5)
  const len = (p: { x: number; y: number }) => Math.hypot((p.x - c.x) * width, (p.y - c.y) * height)
  return { center: [c.x, c.y] as [number, number], radius: [len(inv(1, 0.5)) / width, len(inv(0.5, 1)) / height] as [number, number] }
}

// An angular gradient turns around (0.5, 0.5) of gradient space, starting along its x axis. Back in
// the node: its center (fractions of width and height) and start direction, for CSS
// conic-gradient(from <angle> at x y) (0deg = up, clockwise).
export function conicGeometry(t: Transform | number[][], width: number, height: number) {
  const inv = inverse(t)
  const c = inv(0.5, 0.5)
  const p = inv(1, 0.5)
  const angle = Math.round(((Math.atan2((p.x - c.x) * width, -(p.y - c.y) * height) * 180) / Math.PI + 360) % 360)
  return { center: [c.x, c.y] as [number, number], angle }
}

// White in multiply mode changes nothing underneath (icon sets put it behind every glyph),
// but drawn as a normal fill it's an opaque white square.
export const isNoopMultiply = (blendMode: string | undefined, hex: string) => blendMode === 'MULTIPLY' && /^#ffffff/i.test(hex)

// The same no-op layers in an exported SVG: <rect fill="white" style="mix-blend-mode:multiply"/>.
export const stripNoopMultiply = (svg: string) =>
  svg.replace(/<rect\b[^>]*>/g, (tag) => (/fill="(white|#fff|#ffffff)"/i.test(tag) && /mix-blend-mode:\s*multiply/.test(tag) ? '' : tag))
