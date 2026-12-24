<!-- The first screen: this page as a Figma frame, with its code showing through a drop of liquid.
     It is measured by its own box, so it is a whole page in the hero and in the window of
     SceneWidths. A scene can set --iso (0…1) to turn it and --apart to take its layers apart. -->
<script setup lang="ts">
defineProps<{
  /** How open the drop is, see LiquidLens. */
  open?: () => number
  /** The label Figma shows under a selected frame. */
  size?: string
  /** Only to look at: nothing in it can be clicked or read out. */
  picture?: boolean
}>()
</script>

<template>
  <div class="screen relative">
    <LiquidLens :open="open">
      <template #top>
        <div class="world" :inert="picture">
          <div class="frame">
            <PageFrame />
            <div class="selection" aria-hidden="true"><i /><i /><i /><i /><span v-if="size" class="tabular-nums">{{ size }}</span></div>
          </div>
        </div>
        <slot />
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
    <!-- Over the drop, like the real header is in the hero. -->
    <div v-if="picture" class="absolute top-5 left-1/2 -translate-x-1/2" inert><NavPicture /></div>
  </div>
</template>

<style scoped>
.screen {
  container-type: size;
  width: 100%;
  height: 100%;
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
  transform: translate3d(calc(var(--iso, 0) * 13vw), calc(var(--iso, 0) * 5svh), 0) scale(calc(1 - var(--iso, 0) * 0.45))
    rotateX(calc(var(--iso, 0) * 50deg)) rotateZ(calc(var(--iso, 0) * -30deg));
}

.upright .frame {
  transform: none;
}

/* Figma's selection around the page: inside the screen's edge at first, on the page's own edge
   once it turns. */
.selection {
  position: absolute;
  inset: calc((1 - var(--iso, 0)) * 12px);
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

.code {
  position: absolute;
  bottom: 6cqh;
  left: max(32px, 3.1cqw);
}

.code,
code {
  font: 400 clamp(14px, 1.2cqw, 20px) / 1.6 var(--font-mono);
  letter-spacing: 0;
}

/* The heading's own tags, around the big words. */
code {
  position: absolute;
}

.open {
  bottom: calc(100% - 0.45em);
  left: max(4px, 0.7cqw);
}

.close {
  top: calc(100% + 0.4em);
  right: 0;
}

@media (max-aspect-ratio: 4 / 5) {
  .frame {
    transform: translate3d(calc(var(--iso, 0) * 6vw), calc(var(--iso, 0) * -9svh), 0) scale(calc(1 - var(--iso, 0) * 0.42))
      rotateX(calc(var(--iso, 0) * 46deg)) rotateZ(calc(var(--iso, 0) * -24deg));
  }
}

/* Above the note. */
@container (max-aspect-ratio: 4 / 5) {
  .code {
    bottom: calc(4cqh + 74px);
    left: max(32px, 5.8cqw);
  }
}

/* No room for it above the lead. */
@container (max-height: 600px) {
  .close {
    display: none;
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
