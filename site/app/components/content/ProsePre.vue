<!-- A code block: the dark card of the Figma file. A note after "←" is the lighter comment. -->
<script setup lang="ts">
const props = defineProps<{ code: string }>()
const lines = computed(() =>
  props.code
    .replace(/\n$/, '')
    .split('\n')
    .map((line) => {
      const at = line.indexOf('←')
      return at < 0 ? { code: line, note: '' } : { code: line.slice(0, at), note: line.slice(at) }
    }),
)
</script>

<template>
  <pre class="overflow-x-auto rounded-2xl bg-ice-950 px-5 py-4 font-mono text-[13px] leading-[22px] text-ice-50"><code><template v-for="(line, i) in lines" :key="i">{{ line.code }}<span v-if="line.note" class="text-ice-300">{{ line.note }}</span>
</template></code></pre>
</template>
