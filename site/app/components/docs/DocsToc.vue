<!-- "On this page": the article's sections; the one being read is marked as you scroll. -->
<script setup lang="ts">
const props = defineProps<{ links: { id: string; text: string }[] }>()
const active = ref('')

// The section being read is the last one whose heading has passed under the header.
function update() {
  let current = props.links[0]?.id ?? ''
  for (const link of props.links) {
    const el = document.getElementById(link.id)
    if (el && el.getBoundingClientRect().top < 180) current = link.id
  }
  active.value = current
}
onMounted(() => {
  update()
  addEventListener('scroll', update, { passive: true })
})
onUnmounted(() => removeEventListener('scroll', update))
watch(
  () => props.links,
  () => nextTick(update),
)
</script>

<template>
  <nav aria-label="On this page" class="flex flex-col gap-3 text-base">
    <p class="font-medium text-zinc-950">On this page</p>
    <a
      v-for="link in links"
      :key="link.id"
      :href="`#${link.id}`"
      class="flex gap-3 leading-snug"
      :class="active === link.id ? 'font-medium text-zinc-950' : 'text-ink-muted hover:text-zinc-950'"
    >
      <!-- A handle of Figma's selection, blue where you are. -->
      <span class="mt-1.5 size-2.5 shrink-0 border-2" :class="active === link.id ? 'border-zinc-950 bg-ice-300' : 'border-line-strong'" />
      {{ link.text }}
    </a>
  </nav>
</template>
