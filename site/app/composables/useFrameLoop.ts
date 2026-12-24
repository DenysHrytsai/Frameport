import type { Ref } from 'vue'

/** Runs `frame` on every animation frame while the element is on screen. */
export function useFrameLoop(el: Ref<HTMLElement | null>, frame: (seconds: number) => void) {
  let raf = 0
  let watcher: IntersectionObserver | undefined
  const loop = (ms: number) => {
    raf = requestAnimationFrame(loop)
    frame(ms / 1000)
  }
  onMounted(() => {
    if (!el.value) return
    watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf)
      if (entry?.isIntersecting) raf = requestAnimationFrame(loop)
    })
    watcher.observe(el.value)
  })
  onBeforeUnmount(() => {
    watcher?.disconnect()
    cancelAnimationFrame(raf)
  })
}
