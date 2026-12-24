<!-- The home page: scenes driven by the scroll, with a menu and a footer of its own (no layout). -->
<script setup lang="ts">
definePageMeta({ layout: false })
useSeoMeta({ title: 'Frameport — Drawn in Figma, built in Nuxt' })
</script>

<template>
  <div class="bg-ice-300">
    <header class="fixed inset-x-0 top-5 z-50 flex justify-center"><HomeNav /></header>
    <main>
      <SceneHero />
      <ScrollWords class="bg-white text-zinc-950" text="You draw three frames. Frameport writes every width between them." />
      <SceneWidths />
      <SceneSteps />
      <section class="fine-print">
        <p>
          Frameport is a Figma plugin for people who care how a site looks and would rather not build it twice. You pick the frames. It reads the
          layout, the colors, the type and the prototype, and writes them down as a website: pages, links, hover states and animations, with every
          width between your frames filled in.
        </p>
        <p>
          Before you export, it shows you the pages it found and the places that need a second look. The colors and text styles you named in Figma keep
          their names in the code, together in one file, so changing a color there changes it on every page that uses it.
        </p>
        <p>
          What you get is a plain Nuxt project with TypeScript and Tailwind. Nothing in it depends on Frameport. You can rename it, rewrite it, host it
          anywhere, or never open the plugin again.
        </p>
      </section>
    </main>
    <SceneClose />
  </div>
</template>

<style>
/* The first screen, shared by its drawn layers (PageFrame) and the built version under them. */
.hero-line {
  --size: min(24vw, 43svh);
  position: absolute;
  font-size: var(--size);
  font-weight: 500;
  line-height: 0.86;
  letter-spacing: -0.065em;
  white-space: nowrap;
}

.hero-first {
  top: 13svh;
  left: 2.4vw;
}

.hero-second {
  top: calc(13svh + var(--size) * 0.86);
  right: 3.4vw;
}

.hero-lead {
  bottom: calc(6svh + 80px);
  left: max(32px, 3.1vw);
  width: min(21em, 100vw - 64px);
  font-size: clamp(18px, 1.35vw, 26px);
  line-height: 1.4;
}

.hero-button {
  bottom: 6svh;
  left: max(32px, 3.1vw);
}

.hero-line br {
  display: none;
}

/* A tall screen (4/5 and narrower everywhere on this page): the title takes three lines. */
@media (max-aspect-ratio: 4 / 5) {
  .hero-line {
    --size: min(34vw, 17svh);
  }
  .hero-line br {
    display: inline;
  }
  .hero-first {
    left: 5vw;
  }
  .hero-second {
    top: calc(13svh + var(--size) * 1.72);
    right: 6vw;
  }
  .hero-lead,
  .hero-button {
    left: max(32px, 5.8vw);
  }
  .hero-lead {
    font-size: clamp(18px, 2.7vw, 28px);
  }
}

/* A phone on its side. */
@media (max-height: 500px) {
  .hero-line {
    --size: min(24vw, 36svh);
  }
}

/* A quiet moment before the last screen. */
.fine-print {
  display: grid;
  gap: 1.1em;
  justify-content: center;
  background: var(--color-white);
  padding: 150px 28px;
  color: var(--color-zinc-950);
  font: italic 400 clamp(19px, 1.25vw, 24px) / 1.42 "Newsreader", Georgia, serif;
  text-align: center;
  text-wrap: pretty;
}

@media (max-aspect-ratio: 4 / 5) {
  .fine-print {
    padding-block: 104px;
  }
}

.fine-print p {
  max-width: 60em;
}
</style>
