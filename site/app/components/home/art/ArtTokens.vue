<!-- Colour swatches and a type sample: the design's tokens as they land in @theme.
     The swatches spread apart on hover. -->
<script setup lang="ts">
const SWATCHES = ['bg-ice-800', 'bg-brand', 'bg-ice-100', 'bg-surface']
</script>

<template>
  <span
    v-for="(swatch, i) in SWATCHES"
    :key="swatch"
    class="absolute top-[230px] size-24 rounded-full border-4 border-ice-300 transition-transform duration-500 ease-out-soft group-hover:translate-x-(--spread)"
    :class="swatch"
    :style="{ left: `${36 + i * 64}px`, '--spread': `${i * 8}px` }"
  />
  <div class="absolute top-[408px] left-9 flex w-[296px] items-center gap-5 rounded-panel bg-surface px-6 py-[18px]">
    <span class="text-[56px] leading-[60px] font-medium text-ice-800">Aa</span>
    <span class="flex flex-col gap-0.5 font-mono text-sm leading-[22px] whitespace-nowrap">
      <span class="text-code-attr">--font-sans</span>
      <span class="text-code-string">"Geist", sans-serif</span>
    </span>
  </div>
</template>

