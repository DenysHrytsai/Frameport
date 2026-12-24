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
      <LiquidLens :open="lens">
        <template #top>
          <div class="world">
            <div class="frame">
              <PageFrame />
              <div class="selection" aria-hidden="true"><i /><i /><i /><i /><span class="tabular-nums">{{ size }}</span></div>
            </div>
          </div>
          <h2 class="apart-text text-white">Every layer<br />becomes a tag<br />you can read.</h2>
        </template>

        <template #under>
          <div class="absolute inset-0 bg-zinc-950 text-white">
            <span class="hero-line hero-first">
              Built <br />in
              <code class="open"><b>&lt;h1</b> <i>class</i>=<u>"text-hero"</u><b>&gt;</b></code>
            </span>
            <span class="hero-line hero-second">
              Nuxt
              <code class="open"><b>&lt;span</b> <i>class</i>=<u>"ml-auto"</u><b>&gt;</b></code>
              <code class="close"><b>&lt;/span&gt;&lt;/h1&gt;</b></code>
            </span>
          </div>
          <div class="code font-mono text-white">
            <p><b>&lt;p</b> <i>class</i>=<u>"text-lead"</u><b>&gt;</b></p>
            <p class="pl-[2ch]">Frameport is a Figma plugin…</p>
            <p><b>&lt;/p&gt;</b></p>
            <p><b>&lt;NuxtLink</b> <i>to</i>=<u>"/sign-in"</u><b>&gt;</b></p>
            <p class="pl-[2ch]">Install for Figma</p>
            <p><b>&lt;/NuxtLink&gt;</b></p>
          </div>
        </template>
      </LiquidLens>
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

.world {
  position: absolute;
  inset: 0;
  perspective: 160vmax;
}

.frame {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transform: translate3d(calc(var(--iso) * 13vw), calc(var(--iso) * 5svh), 0) scale(calc(1 - var(--iso) * 0.45))
    rotateX(calc(var(--iso) * 50deg)) rotateZ(calc(var(--iso) * -30deg));
}

.upright .frame {
  transform: none;
}

/* Figma's selection around the page: inside the screen's edge at first, on the page's own edge
   once it turns. */
.selection {
  position: absolute;
  inset: calc((1 - var(--iso)) * 12px);
  border: 2px solid var(--color-zinc-950);
  pointer-events: none;
}

.selection i {
  position: absolute;
  width: 12px;
  height: 12px;
  border: 2px solid var(--color-zinc-950);
  background: var(--color-white);
}

.selection i:nth-child(1) {
  top: -7px;
  left: -7px;
}
.selection i:nth-child(2) {
  top: -7px;
  right: -7px;
}
.selection i:nth-child(3) {
  bottom: -7px;
  left: -7px;
}
.selection i:nth-child(4) {
  right: -7px;
  bottom: -7px;
}

/* The size of the reader's own window, where Figma shows the size of a frame. */
.selection span {
  position: absolute;
  bottom: 0;
  left: 50%;
  translate: -50% 0;
  background: var(--color-zinc-950);
  padding: 4px 10px;
  color: var(--color-white);
  font-size: 14px;
  font-weight: 500;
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

.code {
  position: absolute;
  bottom: 6svh;
  left: max(32px, 3.1vw);
}

.code,
code {
  font: 400 clamp(14px, 1.2vw, 20px) / 1.6 var(--font-mono);
  letter-spacing: 0;
}

/* The heading's own tags, around the big words. */
code {
  position: absolute;
}

.open {
  bottom: calc(100% - 0.45em);
  left: max(4px, 0.7vw);
}

.close {
  top: calc(100% + 0.4em);
  right: 0;
}

@media (max-aspect-ratio: 4 / 5) {
  .frame {
    transform: translate3d(calc(var(--iso) * 6vw), calc(var(--iso) * -9svh), 0) scale(calc(1 - var(--iso) * 0.42))
      rotateX(calc(var(--iso) * 46deg)) rotateZ(calc(var(--iso) * -24deg));
  }
  .apart-text {
    font-size: 11.5vw;
  }
  /* Above the note. */
  .code {
    bottom: calc(4svh + 74px);
    left: max(32px, 5.8vw);
  }
}

/* Tag, attribute and string of the code samples. */
b {
  color: var(--color-ice-300);
  font-weight: 400;
}
i {
  color: var(--color-violet-200);
  font-style: normal;
}
u {
  color: var(--color-ice-100);
  text-decoration: none;
}
</style>
