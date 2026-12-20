<!-- A row of tall cards that scrolls sideways (wheel, swipe, drag of the scrollbar, arrows),
     with the topic chip and the arrows above it. The first time the row comes on screen the
     cards fly out of a stack in the middle of the row and spread to their places. -->
<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import type { Component } from 'vue'

defineProps<{ topic: string; icon: Component; label: string }>()

// One card (420 px) and the gap after it (24 px).
const STEP = 444

const root = useTemplateRef<HTMLElement>('root')
const track = useTemplateRef<HTMLElement>('track')
// Holds the cards back (HomeFeatureCard) until the row is on screen. Only set in the browser,
// so without JavaScript the cards are simply there.
const waiting = ref(false)
// Index of the middle of the cards that fit on screen: the stack the cards fly out of.
const mid = ref(0)
const atStart = ref(true)
const atEnd = ref(false)

function update() {
  const el = track.value
  if (!el) return
  atStart.value = el.scrollLeft <= 1
  atEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
}

// One card per press; scroll-snap settles it on a card edge.
function move(direction: 1 | -1) {
  track.value?.scrollBy({ left: direction * STEP, behavior: 'smooth' })
}

let io: IntersectionObserver | undefined

onMounted(() => {
  update()
  const el = root.value
  if (!el || !track.value || el.getBoundingClientRect().top < innerHeight) return
  // 160 = the row's side padding; the last card has no gap after it.
  const fit = Math.round((track.value.clientWidth - 160 + 24) / STEP)
  mid.value = (Math.max(1, Math.min(track.value.children.length, fit)) - 1) / 2
  waiting.value = true
  io = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      waiting.value = false
      io?.disconnect()
    },
    { threshold: 0.25 },
  )
  io.observe(el)
})

onBeforeUnmount(() => io?.disconnect())
</script>

<template>
  <section ref="root" :aria-label="label" class="relative z-10 flex flex-col gap-10 [view-timeline-name:--rail]" :class="{ 'rail-waiting': waiting }" :style="{ '--mid': mid, '--step': `${STEP}px` }">
    <div class="relative z-10 flex items-center justify-between px-20">
      <p class="flex h-[52px] items-center gap-2.5 rounded-full bg-surface pr-[22px] pl-[18px] text-xl font-medium text-ice-950">
        <component :is="icon" class="size-5" aria-hidden="true" />
        {{ topic }}
      </p>
      <div class="flex gap-1 rounded-full bg-surface p-1.5">
        <button
          v-for="[dir, Icon, disabled, name] in [[-1, ChevronLeft, atStart, 'Previous'], [1, ChevronRight, atEnd, 'Next']] as const"
          :key="dir"
          type="button"
          :aria-label="`${name} card`"
          :disabled="disabled"
          class="flex size-10 items-center justify-center rounded-full bg-ice-100 text-ice-950 transition-colors duration-200 hover:bg-ice-200 disabled:cursor-default disabled:bg-transparent disabled:text-ink-subtle"
          @click="move(dir)"
        >
          <component :is="Icon" class="size-[18px]" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div
      ref="track"
      class="-my-10 flex snap-x snap-mandatory scroll-px-20 gap-6 overflow-x-auto overscroll-x-contain px-20 py-10 [scrollbar-width:none]"
      tabindex="0"
      @scroll.passive="update"
    >
      <slot />
    </div>
  </section>
</template>

<style scoped>
/* Until the row is on screen its cards wait stacked in the middle, small and fanned out;
   each card's transition (HomeFeatureCard) springs it to its place, one after another. */
@media (prefers-reduced-motion: no-preference) {
  .rail-waiting :slotted(.feature-card) {
    opacity: 0;
    translate: calc((var(--mid) - var(--i)) * var(--step)) 60px;
    scale: 0.8;
    rotate: calc((var(--i) - var(--mid)) * 5deg);
  }
}
</style>
