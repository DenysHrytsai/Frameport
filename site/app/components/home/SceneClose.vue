<!-- The last screen: the name, the liquid from the first screen again, and the way to the plugin.
     The footer lies on it, so the liquid can recolor it too. -->
<template>
  <section class="last relative h-svh">
    <LiquidLens>
      <template #top>
        <div class="absolute inset-0 bg-ice-300" />
        <p class="big text-zinc-950" aria-label="Frameport" role="img"><span>Frame</span><span>port</span></p>
        <CloseLayer />
      </template>
      <template #under>
        <div class="absolute inset-0 bg-zinc-950" />
        <p class="big text-ice-300"><span>npm</span><span>run <br />dev</span></p>
        <CloseLayer dark />
      </template>
    </LiquidLens>
  </section>
</template>

<style scoped>
.last {
  min-height: 640px;
}

.big {
  position: absolute;
  top: 9svh;
  left: max(24px, 2.2vw);
  font-size: min(20.8vw, 44svh); /* the longest line ends before the logo and the button */
  font-weight: 500;
  line-height: 0.82;
  letter-spacing: -0.07em;
  white-space: nowrap;
}

.big span {
  display: block;
}

.big br {
  display: none;
}

@media (max-aspect-ratio: 4 / 5) {
  .big {
    top: 13svh;
    left: 5vw;
    font-size: min(34vw, 17svh);
  }
  .big br {
    display: inline;
  }
}

/* A phone on its side. */
@media (max-height: 500px) and (min-aspect-ratio: 4 / 5) {
  .last {
    min-height: 0;
  }
  .big {
    font-size: min(20.8vw, 36svh);
  }
}
</style>
