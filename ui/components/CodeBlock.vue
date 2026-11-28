<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ code: string }>()

// Tags, attribute names and strings in color; the rest as is. Text nodes, no v-html.
const TOKEN = /(<\/?[A-Za-z][\w-]*|\/?>)|([:@#]?[\w.-]+)(?==)|("[^"]*"|'[^']*')/g

const parts = computed(() => {
  const out: { text: string; cls?: string }[] = []
  let last = 0
  for (const m of props.code.matchAll(TOKEN)) {
    if (m.index > last) out.push({ text: props.code.slice(last, m.index) })
    out.push({ text: m[0], cls: m[1] ? 'text-code-tag' : m[2] ? 'text-code-attr' : 'text-code-string' })
    last = m.index + m[0].length
  }
  if (last < props.code.length) out.push({ text: props.code.slice(last) })
  return out
})
</script>

<template>
  <pre
    class="overflow-x-auto rounded-md [scrollbar-width:thin] bg-bg-secondary px-3 py-2.5 font-mono text-[11px] leading-[18px] text-fg"
  ><span v-for="(p, i) in parts" :key="i" :class="p.cls">{{ p.text }}</span></pre>
</template>
