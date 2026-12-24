<!-- The home page: scenes driven by the scroll, with a menu of its own (no layout). -->
<script setup lang="ts">
definePageMeta({ layout: false })
useSeoMeta({ title: 'Frameport — Drawn in Figma, built in Nuxt' })
</script>

<template>
  <div class="bg-ice-300">
    <header class="@container fixed inset-x-0 top-5 z-50 flex justify-center"><HomeNav /></header>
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
      <SceneClose />
    </main>
  </div>
</template>

<style>
/* The first screen, shared by its drawn layers (PageFrame) and the built version under them. Its units are
   those of the screen it is drawn on (HeroScreen), which is not always the whole window. */
.hero-line {
  /* Clear of the menu on a low screen. */
  --top: max(13cqh, 92px);
  /* The last part keeps the second line off the lead: either above it or to its right. */
  --size: min(24cqw, 43cqh, max((94cqh - var(--top) - 170px) / 1.6, 38cqw - 165px));
  position: absolute;
  font-size: var(--size);
  font-weight: 500;
  line-height: 0.86;
  letter-spacing: -0.065em;
  white-space: nowrap;
}

.hero-first {
  top: var(--top);
  left: 2.4cqw;
}

.hero-second {
  top: calc(var(--top) + var(--size) * 0.86);
  right: 3.4cqw;
}

.hero-lead {
  bottom: calc(6cqh + 80px);
  left: max(32px, 3.1cqw);
  width: min(21em, 100cqw - 64px);
  font-size: clamp(18px, 1.35cqw, 26px);
  line-height: 1.4;
}

.hero-button {
  bottom: 6cqh;
  left: max(32px, 3.1cqw);
}

.hero-line br {
  display: none;
}

/* A tall screen (4/5 and narrower everywhere on this page): the title takes three lines. */
@container (max-aspect-ratio: 4 / 5) {
  .hero-line {
    --size: min(34cqw, 17cqh, (94cqh - var(--top) - 195px) / 2.6);
  }
  .hero-line br {
    display: inline;
  }
  .hero-first {
    left: 5cqw;
  }
  .hero-second {
    top: calc(var(--top) + var(--size) * 1.72);
    right: 6cqw;
  }
  .hero-lead,
  .hero-button {
    left: max(32px, 5.8cqw);
  }
  .hero-lead {
    font-size: clamp(18px, 2.7cqw, 28px);
  }
}

/* A phone on its side. */
@container (max-height: 500px) {
  .hero-line {
    --top: 13cqh;
    --size: min(24cqw, 36cqh);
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
