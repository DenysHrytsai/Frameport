<!-- Two layers on top of each other. A drop of liquid follows the pointer and shows the lower one
     through the upper one; without a pointer it wanders on its own. -->
<script setup lang="ts">
const { open = () => 1, center = [0.36, 0.42] } = defineProps<{
  /** Size of the drop, 0 (closed) to 1. A function, so a scroll scene can drive it every frame. */
  open?: () => number
  /** The point it wanders around, as parts of the width and the height. */
  center?: [number, number]
}>()

const root = useTemplateRef<HTMLElement>('root')
const under = useTemplateRef<HTMLElement>('under')
const rim = useTemplateRef<HTMLElement>('rim')

// The drop is a chain: each blob follows the one before it, so a quick move stretches it.
const BLOBS = [
  { x: 0, y: 0, r: 1, follow: 0.17 },
  { x: 0, y: 0, r: 0.74, follow: 0.11 },
  { x: 0, y: 0, r: 0.5, follow: 0.1 },
  { x: 0, y: 0, r: 0.26, follow: 0.09 },
]
const ANGLES = 72
let pointer: { x: number; y: number } | null = null
let started = false
let reduce = false

onMounted(() => {
  reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
})

function move(event: PointerEvent) {
  if (event.pointerType === 'touch' || !root.value) return
  const box = root.value.getBoundingClientRect()
  const scale = root.value.clientWidth / box.width // the box may be drawn smaller than it is
  pointer = { x: (event.clientX - box.left) * scale, y: (event.clientY - box.top) * scale }
}

/** The outline around all blobs, found by walking out from the first one until the field fades. */
function outline(radius: number, time: number) {
  const [head] = BLOBS
  if (!head) return ''
  const points: [number, number][] = []
  for (let i = 0; i < ANGLES; i++) {
    const angle = (i / ANGLES) * Math.PI * 2
    const wave = reduce ? 1 : 1 + 0.045 * Math.sin(angle * 3 + time * 1.7) + 0.03 * Math.sin(angle * 5 - time * 2.3)
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
    const inside = (at: number) => {
      const [px, py] = [head.x + dx * at, head.y + dy * at]
      let field = 0
      for (const blob of BLOBS) field += (blob.r * radius * wave) ** 2 / ((px - blob.x) ** 2 + (py - blob.y) ** 2 + 1)
      return field > 1.7
    }
    const step = radius * 0.08
    let far = radius * 0.4
    while (far < radius * 5 && inside(far)) far += step
    // Halve the last step until the edge is within a fraction of a pixel.
    for (let half = step / 2; half > 0.1; half /= 2) far += inside(far) ? half : -half
    points.push([head.x + dx * far, head.y + dy * far])
  }
  const middle = (i: number) => {
    const [ax, ay] = points[i % ANGLES] ?? [0, 0]
    const [bx, by] = points[(i + 1) % ANGLES] ?? [0, 0]
    return `${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2).toFixed(1)}`
  }
  return `M${middle(ANGLES - 1)}${points.map(([x, y], i) => `Q${x.toFixed(1)} ${y.toFixed(1)} ${middle(i)}`).join('')}Z`
}

useFrameLoop(root, (time) => {
  if (!root.value || !under.value || !rim.value) return
  const size = open()
  under.value.style.visibility = rim.value.style.visibility = size > 0.01 ? 'visible' : 'hidden'
  if (size <= 0.01) return
  const { clientWidth: width, clientHeight: height } = root.value
  let target = pointer
  if (!target) {
    const t = reduce ? 0.6 : time
    target = { x: width * (center[0] + 0.24 * Math.sin(t * 0.55)), y: height * (center[1] + 0.17 * Math.sin(t * 0.83 + 1)) }
  }
  for (const blob of BLOBS) {
    const follow = started ? blob.follow : 1
    blob.x += (target.x - blob.x) * follow
    blob.y += (target.y - blob.y) * follow
    target = blob
  }
  started = true
  const radius = Math.min(width, height) * 0.24 * size
  under.value.style.clipPath = `path("${outline(radius, time)}")`
  rim.value.style.clipPath = `path("${outline(radius + 5, time)}")`
})
</script>

<template>
  <div ref="root" class="relative size-full overflow-hidden" @pointermove="move" @pointerleave="pointer = null">
    <slot name="top" />
    <div ref="rim" class="pointer-events-none invisible absolute inset-0 bg-white" />
    <div ref="under" class="pointer-events-none invisible absolute inset-0" inert>
      <slot name="under" />
    </div>
  </div>
</template>
