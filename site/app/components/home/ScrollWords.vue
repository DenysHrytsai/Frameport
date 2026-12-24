<!-- A sentence in display size whose words light up one by one as it scrolls through the screen. -->
<script setup lang="ts">
const { text } = defineProps<{ text: string }>()
const words = computed(() => text.split(' '))
const root = useTemplateRef<HTMLElement>('root')
useScrub(root, (p) => root.value?.style.setProperty('--at', (ramp(p, 0, 0.8) * words.value.length).toFixed(2)))
</script>

<template>
  <section ref="root" class="relative h-[190svh]">
    <p class="words sticky top-0 flex h-svh flex-wrap content-center gap-x-[0.24em]">
      <span v-for="(word, i) in words" :key="i" :style="{ '--i': i }">{{ word }}</span>
    </p>
  </section>
</template>

<style scoped>
.words {
  padding-inline: max(28px, 2.8vw);
  font-size: max(min(8.4vw, 15svh), min(13.4vw, 9svh)); /* the second one wins on a tall screen */
  font-weight: 500;
  line-height: 0.98;
  letter-spacing: -0.05em;
}

.words span {
  opacity: clamp(0.13, calc(var(--at, 0) - var(--i)), 1);
}
</style>
