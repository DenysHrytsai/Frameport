<!-- "On this page": the article's sections; the one being read is marked as you scroll. -->
<script setup lang="ts">
import { Github } from 'lucide-vue-next'

const props = defineProps<{ links: { id: string; text: string }[]; file: string }>()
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
  <nav aria-label="On this page" class="flex flex-col gap-2.5">
    <p class="font-mono text-[11px] font-medium tracking-[0.08em] text-ink-subtle uppercase">On this page</p>
    <a
      v-for="link in links"
      :key="link.id"
      :href="`#${link.id}`"
      class="flex items-center gap-2.5 text-[13px]"
      :class="active === link.id ? 'font-medium text-ice-800' : 'text-ink-muted hover:text-ice-950'"
    >
      <span class="h-4 w-0.5 shrink-0 rounded-[1px]" :class="active === link.id ? 'bg-ice-500' : 'bg-line'" />
      {{ link.text }}
    </a>
    <a :href="`${REPO_URL}/edit/main/${file}`" target="_blank" class="flex items-center gap-1.5 pt-3.5 text-[13px] text-ink-muted hover:text-ice-950">
      <Github class="size-3.5" aria-hidden="true" />
      Edit this page on GitHub
    </a>
  </nav>
</template>
