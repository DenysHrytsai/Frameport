import type { Ref } from 'vue'

/** Calls `draw` with how far a tall section has been scrolled through (0…1). The value follows
    the scroll with a short delay, so wheel steps read as one movement. */
export function useScrub(track: Ref<HTMLElement | null>, draw: (progress: number) => void) {
  let raf = 0
  let shown = -1
  let last = 0
  let reduce = false

  function tick(now: number) {
    raf = 0
    // By elapsed time, so the delay is the same on a 60 and a 120 Hz screen.
    const follow = 1 - Math.exp(-Math.min(now - last, 50) / 70)
    last = now
    if (!track.value) return
    const { top, height } = track.value.getBoundingClientRect()
    const target = clamp(-top / Math.max(1, height - innerHeight))
    shown = shown < 0 || reduce || Math.abs(target - shown) < 0.0004 ? target : shown + (target - shown) * follow
    draw(shown)
    if (shown !== target) wake()
  }
  function wake() {
    raf ||= requestAnimationFrame(tick)
  }

  onMounted(() => {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    addEventListener('scroll', wake, { passive: true })
    addEventListener('resize', wake)
    wake()
  })
  onBeforeUnmount(() => {
    removeEventListener('scroll', wake)
    removeEventListener('resize', wake)
    cancelAnimationFrame(raf)
  })
}
