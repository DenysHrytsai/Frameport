<!-- One shot, driven by the scroll: this page as a Figma frame, with its code showing through a
     drop of liquid → the page turns and comes apart into layers → it closes again and the liquid
     floods it: the same page, built. -->
<script setup lang="ts">
const track = useTemplateRef<HTMLElement>('track')
const stage = useTemplateRef<HTMLElement>('stage')
const size = ref('')
let progress = 0
let flood = 1

function measure() {
  size.value = `${innerWidth} × ${innerHeight}`
  // How many times the drop has to grow to cover the screen from any corner.
  flood = (Math.hypot(innerWidth, innerHeight) / Math.min(innerWidth, innerHeight)) * 6
}
onMounted(() => {
  measure()
  addEventListener('resize', measure)
})
onBeforeUnmount(() => removeEventListener('resize', measure))

useScrub(track, (p) => {
  progress = p
  const iso = ramp(p, 0.04, 0.24) * (1 - ramp(p, 0.58, 0.76))
  const set = (name: string, value: number) => stage.value?.style.setProperty(name, value.toFixed(4))
  // Upright: no transform left, so the browser draws the text sharp.
  stage.value?.classList.toggle('upright', iso === 0)
  set('--iso', iso)
  set('--apart', ramp(p, 0.2, 0.4) * (1 - ramp(p, 0.54, 0.68)))
  set('--text', ramp(p, 0.28, 0.38) * (1 - ramp(p, 0.54, 0.62)))
  set('--note', ramp(p, 0.93, 0.98))
})

const lens = () => (progress < 0.5 ? 1 - ramp(progress, 0.01, 0.07) : ramp(progress, 0.77, 0.97) ** 2 * flood)
</script>

<template>
  <section ref="track" class="relative h-[620svh] bg-zinc-950">
    <div ref="stage" class="stage upright sticky top-0 h-svh overflow-hidden">
      <HeroScreen :open="lens" :size="size">
        <h2 class="apart-text text-white">Every layer<br />becomes a tag<br />you can read.</h2>
      </HeroScreen>
      <p class="note">Same page. Now it is code.</p>
    </div>
  </section>
</template>

<style scoped>
.stage {
  --iso: 0;
  --apart: 0;
  --text: 0;
  --note: 0;
}

.apart-text {
  position: absolute;
  bottom: 7svh;
  left: max(28px, 2.8vw);
  font-size: min(5.4vw, 11svh);
  font-weight: 500;
  line-height: 0.98;
  letter-spacing: -0.045em;
  opacity: var(--text);
  translate: 0 calc((1 - var(--text)) * 40px);
  pointer-events: none;
}

.note {
  position: absolute;
  bottom: 4svh;
  left: 50%;
  translate: -50% calc((1 - var(--note)) * 24px);
  border-radius: 99px;
  background: var(--color-white);
  padding: 14px 24px;
  color: var(--color-zinc-950);
  font-size: 17px;
  font-weight: 500;
  white-space: nowrap;
  opacity: var(--note);
  pointer-events: none;
}

@media (max-aspect-ratio: 4 / 5) {
  .apart-text {
    font-size: 11.5vw;
  }
}
</style>
