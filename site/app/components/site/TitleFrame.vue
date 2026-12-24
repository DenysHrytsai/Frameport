<!-- The top of a page: its title as a selected layer in Figma, with the layer's name over it.
     The liquid from the home page shows the file the page is written in, or the folder it lists. -->
<script setup lang="ts">
const { kind = 'Markdown' } = defineProps<{ name: string; title: string; file: string; kind?: string }>()
</script>

<template>
  <section>
    <LiquidLens :open="() => 1.35" :center="[0.32, 0.62]">
      <template #top>
        <div class="place bg-ice-300 text-zinc-950">
          <p class="name">{{ name }}</p>
          <h1 class="title text-title">{{ title }}<SelectionFrame class="inset-0" /></h1>
        </div>
      </template>
      <template #under>
        <div class="place h-full bg-zinc-950 text-ice-300">
          <p class="name">{{ kind }}</p>
          <p class="title text-title">{{ file }}</p>
        </div>
      </template>
    </LiquidLens>
  </section>
</template>

<style scoped>
.place {
  padding: 112px 40px 64px;
}

.name {
  margin-bottom: 12px;
  font-size: 16px;
  font-weight: 500;
}

.title {
  position: relative;
  width: fit-content;
  padding: 0.06em 0.12em 0.16em;
}

@media (max-width: 1023px) {
  .place {
    padding: 104px 20px 44px;
  }
}
</style>
