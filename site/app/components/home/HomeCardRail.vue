<!-- A row of tall cards that scrolls sideways (wheel, swipe, drag of the scrollbar, arrows),
     with a topic chip under it. Cards come in from the right as the row reaches the screen. -->
<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import type { Component } from 'vue'

defineProps<{ topic: string; icon: Component; label: string }>()

const track = useTemplateRef<HTMLElement>('track')
const atStart = ref(true)
const atEnd = ref(false)

function update() {
  const el = track.value
  if (!el) return
  atStart.value = el.scrollLeft <= 1
  atEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
}

// One card (420 px) plus the gap (24 px) per press; scroll-snap settles it on a card edge.
function move(direction: 1 | -1) {
  track.value?.scrollBy({ left: direction * 444, behavior: 'smooth' })
}

onMounted(update)
</script>

<template>
  <section :aria-label="label" class="flex flex-col gap-10 [view-timeline-name:--rail]">
    <div
      ref="track"
      class="flex snap-x snap-mandatory scroll-px-20 gap-6 overflow-x-auto overscroll-x-contain px-20 [scrollbar-width:none]"
      tabindex="0"
      @scroll.passive="update"
    >
      <slot />
      <span class="w-14 shrink-0" aria-hidden="true" />
    </div>

    <div class="flex items-center justify-between px-20">
      <p class="flex h-12 items-center gap-2.5 rounded-full bg-surface pr-[22px] pl-[18px] text-xl font-medium text-ice-800">
        <component :is="icon" class="size-5" aria-hidden="true" />
        {{ topic }}
      </p>
      <div class="flex gap-1 rounded-full bg-surface p-1">
        <button
          v-for="[dir, Icon, disabled, name] in [[-1, ChevronLeft, atStart, 'Previous'], [1, ChevronRight, atEnd, 'Next']] as const"
          :key="dir"
          type="button"
          :aria-label="`${name} card`"
          :disabled="disabled"
          class="flex size-10 items-center justify-center rounded-full bg-ice-100 text-ice-800 transition-colors duration-200 hover:bg-ice-200 disabled:cursor-default disabled:bg-transparent disabled:text-ink-subtle"
          @click="move(dir)"
        >
          <component :is="Icon" class="size-[18px]" aria-hidden="true" />
        </button>
      </div>
    </div>
  </section>
</template>
