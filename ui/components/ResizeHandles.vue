<script setup lang="ts">
import { ref } from 'vue'
import { send } from '../plugin.ts'

// Drag the right or bottom edge (or the corner) to resize the plugin window. The plugin clamps
// the size and saves it on release.
// Figma stops sending pointer events once the cursor leaves the plugin window, so a growing edge
// runs up to LEAD px ahead of the cursor (gradually, no jumps) and keeps it inside.
// Screen coordinates, not clientX: they don't depend on where Figma places the window.
const LEAD = 48
const grow = (d: number) => d + Math.min(LEAD, Math.max(0, d))

// The drag's cursor; while set, a full-window layer keeps the pointer events from the preview iframe.
const cursor = ref('')

function start(e: PointerEvent, x: boolean, y: boolean) {
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  const from = { x: e.screenX, y: e.screenY, width: window.innerWidth, height: window.innerHeight }
  let size = { width: from.width, height: from.height }
  let frame = 0

  function move(ev: PointerEvent) {
    if (!ev.buttons) return stop() // released outside the window
    size = {
      width: x ? from.width + grow(ev.screenX - from.x) : from.width,
      height: y ? from.height + grow(ev.screenY - from.y) : from.height,
    }
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => send({ type: 'resize', ...size }))
  }
  function stop() {
    cancelAnimationFrame(frame)
    cursor.value = ''
    send({ type: 'resize', ...size, save: true })
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
  }

  cursor.value = x && y ? 'nwse-resize' : x ? 'ew-resize' : 'ns-resize'
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
}
</script>

<template>
  <div v-if="cursor" class="fixed inset-0 z-40" :style="{ cursor }" />
  <div class="absolute inset-y-0 right-0 z-20 w-1 cursor-ew-resize" aria-hidden="true" @pointerdown="start($event, true, false)" />
  <div class="absolute inset-x-0 bottom-0 z-20 h-1 cursor-ns-resize" aria-hidden="true" @pointerdown="start($event, false, true)" />
  <span
    class="absolute right-0 bottom-0 z-30 flex size-5 cursor-nwse-resize items-end justify-end p-1 text-fg-tertiary"
    title="Resize"
    aria-hidden="true"
    @pointerdown="start($event, true, true)"
  >
    <svg viewBox="0 0 8 8" class="size-2" fill="none" stroke="currentColor" stroke-width="1"><path d="M7 1L1 7M7 4L4 7" /></svg>
  </span>
</template>
