<!-- The first screen of this page in a window that narrows with the scroll; its edge can also be
     dragged. The number behind it is the window's real width. A tall screen has no room for a desktop
     page, so there the window is a scaled-down one that turns from a desktop into a phone. -->
<script setup lang="ts">
const track = useTemplateRef<HTMLElement>('track')
const pane = useTemplateRef<HTMLElement>('pane')
const width = ref(1180)
const scale = ref(1)
const height = ref('62svh')
const held = ref(false)
const MIN = 340
// The margin leaves room for "Drag me" beside the window.
const max = () => clamp((innerWidth - 250) / scale.value, MIN, 1240)

// How wide the window is, from 0 (MIN) to 1 (max). The scroll moves it from wherever it is now, so
// after a drag it goes on from the dragged width and still reaches the end with the scene.
let share = 1
let last = 0

useScrub(track, (p) => {
  const now = ramp(p, 0.08, 0.92)
  if (!held.value) {
    if (now > last) share *= (1 - now) / (1 - last)
    if (now < last) share = 1 - ((1 - share) * now) / last
  }
  last = now
  const at = 1 - share
  const screen = pane.value?.parentElement
  if (screen && innerWidth / innerHeight <= 0.8) {
    const wide = innerWidth - 32
    const tall = screen.clientHeight * 0.62
    width.value = Math.round(mix(1240, MIN, at))
    scale.value = mix(wide, Math.min(MIN, wide * 0.78), at) / width.value
    height.value = `${mix(Math.min(wide * 0.85, tall), tall, at)}px`
    return
  }
  scale.value = innerHeight < 500 ? 0.55 : 1 // a phone on its side
  height.value = '62svh'
  width.value = Math.round(mix(max(), MIN, at))
})

const fit = (px: number) => {
  width.value = Math.round(clamp(px, MIN, max()))
  share = (width.value - MIN) / Math.max(1, max() - MIN)
}
function drag(event: PointerEvent) {
  if (!held.value || !pane.value) return
  const box = pane.value.getBoundingClientRect()
  fit((Math.abs(event.clientX - (box.left + box.width / 2)) * 2) / scale.value)
}
function grab(event: PointerEvent) {
  held.value = true
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
</script>

<template>
  <section ref="track" class="relative h-[320svh] bg-white text-zinc-950">
    <div class="sticky top-0 flex h-svh flex-col items-center overflow-hidden">
      <p class="number text-ice-200 tabular-nums" aria-hidden="true">{{ width }}</p>
      <div ref="pane" class="pane" :style="{ width: `${width * scale}px`, height }">
        <div class="h-full overflow-hidden rounded-t-[14px]">
          <div class="origin-top-left" :style="{ width: `${width}px`, height: `${100 / scale}%`, scale }"><HeroScreen class="upright" picture /></div>
        </div>
        <button
          type="button"
          role="slider"
          aria-label="Page width"
          :aria-valuenow="width"
          :aria-valuemin="MIN"
          aria-valuemax="1240"
          class="edge"
          :class="{ held }"
          @pointerdown="grab"
          @pointermove="drag"
          @pointerup="held = false"
          @pointercancel="held = false"
          @keydown.left.prevent="fit(width - 40)"
          @keydown.right.prevent="fit(width + 40)"
        >
          <span>Drag me</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.number {
  position: absolute;
  top: 1svh;
  font-size: min(37vw, 74svh);
  font-weight: 500;
  line-height: 0.9;
  letter-spacing: -0.07em;
}

.pane {
  position: absolute;
  bottom: 0;
  border-radius: 14px 14px 0 0;
  box-shadow: 0 0 0 1px rgb(17 17 19 / 0.12), 0 30px 80px rgb(11 44 82 / 0.28);
}

.edge {
  position: absolute;
  top: 0;
  right: -22px;
  bottom: 0;
  width: 44px;
  cursor: ew-resize;
  touch-action: none;
}

.edge::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 20px;
  width: 4px;
  background: var(--color-ice-500);
}

.edge span {
  position: absolute;
  top: 45%;
  left: 34px;
  translate: 0 -50%;
  border-radius: 99px;
  background: var(--color-zinc-950);
  padding: 12px 20px;
  color: var(--color-white);
  font-size: 16px;
  font-weight: 500;
  white-space: nowrap;
  transition: scale 0.25s var(--ease-out-soft);
}

.edge:hover span,
.edge.held span {
  scale: 1.12;
}

@media (max-aspect-ratio: 4 / 5) {
  .number {
    top: 13svh;
    font-size: 42vw;
  }
  .edge {
    display: none;
  }
}
</style>
