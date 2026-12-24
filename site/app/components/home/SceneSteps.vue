<!-- Pick, check, export: three words as tall as the screen slide past with the plugin's own window
     in front of each. The windows turn to face the reader as they reach the middle. -->
<script setup lang="ts">
const STEPS = [
  {
    word: 'Pick',
    text: 'Choose the frames. Each one is a page with its own route.',
    src: '/home/plugin-pages.webp',
    alt: 'The Pages tab of the plugin with four pages',
  },
  {
    word: 'Check',
    text: 'Click any layer and read the code it will become.',
    src: '/home/plugin-inspect.webp',
    alt: 'The Inspect tab of the plugin with the code of a header',
  },
  {
    word: 'Export',
    text: 'Get a zip, or save the project to your account.',
    src: '/home/plugin-export.webp',
    alt: 'The Export sheet of the plugin while it writes files',
  },
]
const track = useTemplateRef<HTMLElement>('track')
const row = useTemplateRef<HTMLElement>('row')

useScrub(track, (p) => {
  const el = row.value
  if (!el) return
  el.style.transform = `translate3d(${(-p * (el.scrollWidth - innerWidth)).toFixed(1)}px,0,0)`
  for (const step of el.children as unknown as HTMLElement[]) {
    const box = step.getBoundingClientRect()
    // −1 when the step enters on the right, 0 in the middle, 1 when it leaves on the left.
    const at = clamp((innerWidth / 2 - (box.left + box.width / 2)) / innerWidth, -1, 1)
    step.style.setProperty('--at', at.toFixed(4))
  }
})
</script>

<template>
  <section ref="track" class="relative h-[460svh] bg-zinc-950 text-white">
    <div class="sticky top-0 h-svh overflow-hidden">
      <ol ref="row" class="flex h-full w-max will-change-transform">
        <li v-for="step in STEPS" :key="step.word" class="step">
          <h3 class="word text-ice-300">{{ step.word }}</h3>
          <img :src="step.src" :alt="step.alt" class="window" width="880" height="1440" />
          <p class="text">{{ step.text }}</p>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.step {
  --at: 0;
  position: relative;
  flex: none;
  width: 112vw;
  height: 100%;
  perspective: 1800px;
}

.word {
  position: absolute;
  top: 50%;
  left: 50%;
  translate: calc(-50% - var(--at) * 26vw) -54%;
  font-size: min(41vw, 84svh);
  font-weight: 500;
  line-height: 0.8;
  letter-spacing: -0.075em;
  white-space: nowrap;
}

.window {
  position: absolute;
  top: 11svh;
  left: 50%;
  width: auto;
  height: 78svh;
  border-radius: 1.4svh;
  box-shadow: 0 40px 120px rgb(0 0 0 / 0.7);
  transform: translateX(-50%) rotateY(calc(var(--at) * 58deg)) rotateX(calc(var(--at) * 10deg)) rotateZ(calc(var(--at) * -9deg));
}

.text {
  position: absolute;
  bottom: 11svh;
  left: calc(50% + 28svh);
  max-width: 11em;
  font-size: min(2.5vw, 34px);
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: -0.025em;
  text-shadow: 0 0 24px var(--color-zinc-950);
  opacity: calc(1 - max(var(--at), -1 * var(--at)) * 3.4);
}

/* A tall screen: the word on top, the window over its feet, the text under both. */
@media (max-aspect-ratio: 4 / 5) {
  .step {
    width: 100vw;
  }
  .word {
    top: 13svh;
    translate: calc(-50% - var(--at) * 26vw) 0;
    font-size: min(31vw, 17svh);
  }
  .window {
    top: calc(13svh + min(31vw, 17svh) * 0.88);
    height: 55svh;
  }
  .text {
    right: 6vw;
    bottom: 5svh;
    left: 6vw;
    max-width: none;
    font-size: min(6vw, 34px);
    text-align: center;
    text-wrap: balance;
  }
}
</style>
