<!-- Links between the docs are written for GitHub (notation.md#…); on the site they drop the .md. -->
<script setup lang="ts">
const props = defineProps<{ href: string; target?: string }>()
const to = computed(() => (/^https?:/.test(props.href) ? props.href : props.href.replace(/\.md(?=#|$)/, '')))
</script>

<template>
  <NuxtLink :to="to" :target="to.startsWith('http') ? '_blank' : target"><slot /></NuxtLink>
</template>
