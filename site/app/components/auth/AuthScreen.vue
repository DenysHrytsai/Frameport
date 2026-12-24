<!-- A screen of signing in: one or two huge words on a blue frame, selected like in Figma, with the
     liquid from the home page, and what to do beside it. On a small screen the frame is on top. -->
<script setup lang="ts">
const { title, code } = defineProps<{
  /** The words, a line each. */
  title: string[]
  /** What the liquid shows in their place: the same thing the way a browser says it. */
  code: string[]
}>()
const letters = computed(() => Math.max(...title.map((line) => line.length)))
</script>

<template>
  <div class="auth" :style="{ '--letters': letters, '--lines': title.length }">
    <div class="cover">
      <LiquidLens :center="[0.42, 0.6]">
        <template #top>
          <div class="absolute inset-0 bg-ice-300 text-zinc-950">
            <NuxtLink to="/" class="logo" aria-label="Frameport home"><LogoMark class="size-full" /></NuxtLink>
            <h1 class="words" :aria-label="title.join(' ')"><span v-for="line in title" :key="line">{{ line }}</span></h1>
            <SelectionFrame class="inset-3" />
          </div>
        </template>
        <template #under>
          <div class="absolute inset-0 bg-zinc-950 text-ice-300">
            <LogoMark class="logo" />
            <p class="words"><span v-for="line in code" :key="line">{{ line }}</span></p>
          </div>
        </template>
      </LiquidLens>
    </div>

    <section class="side"><slot /></section>
  </div>
</template>

<style scoped>
.auth {
  --width: 55vw;
  --height: calc(100svh - 80px);
  --top: 140px; /* the logo and the air around it */
  display: grid;
  grid-template-columns: var(--width) 1fr;
  padding: 40px 0 40px 40px;
}

.cover {
  position: sticky;
  top: 40px;
  height: var(--height);
}

/* In both layers, so it turns blue under the liquid. */
.logo {
  position: absolute;
  top: max(28px, 2.6vw);
  left: max(32px, 3.4vw);
  width: clamp(36px, 3.6vw, 64px);
  height: clamp(36px, 3.6vw, 64px);
}

/* As large as the longest line and the height under the logo allow. */
.words {
  position: absolute;
  bottom: calc(0.14em + 16px); /* clear of the outline, with the tails of g and p */
  left: max(28px, 2.6vw);
  font-size: min((var(--width) - 80px) / (var(--letters) * 0.57), (var(--height) - var(--top)) / (var(--lines) * 0.82 + 0.3));
  font-weight: 500;
  line-height: 0.82;
  letter-spacing: -0.07em;
  white-space: nowrap;
}

.words span {
  display: block;
}

.side {
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  padding: 72px 40px 0;
}

@media (max-width: 1023px) {
  .auth {
    --width: calc(100vw - 40px);
    --height: max(36svh, 240px);
    --top: 80px;
    grid-template-columns: minmax(0, 1fr);
    padding: 68px 20px 48px;
  }
  .cover {
    position: relative;
    top: 0;
  }
  .side {
    padding: 36px 0 0;
  }
}
</style>
