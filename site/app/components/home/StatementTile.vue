<!-- The 88 × 81 tile inside a statement line: the Frameport mark or the code brackets. -->
<script setup lang="ts">
import { Code } from 'lucide-vue-next'

withDefaults(defineProps<{ kind?: 'mark' | 'code'; tone?: 'ice-200' | 'ice-300'; tilt?: number }>(), {
  kind: 'mark',
  tone: 'ice-200',
  tilt: 0,
})
</script>

<template>
  <span
    class="flex h-[81px] w-[88px] items-center justify-center rounded-[22px]"
    :class="kind === 'code' ? 'bg-ice-800 text-ice-200' : tone === 'ice-300' ? 'bg-ice-300 text-ice-800' : 'bg-ice-200 text-ice-800'"
    :style="{ rotate: `${tilt}deg` }"
  >
    <Code v-if="kind === 'code'" class="size-11" :stroke-width="2" />
    <LogoMark v-else class="size-14" />
  </span>
</template>
