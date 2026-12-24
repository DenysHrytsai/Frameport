<!-- Links between the docs are written for GitHub (notation.md#…); on the site they drop the .md.
     The plugin's zip is a file to download, not a page for the router. -->
<script setup lang="ts">
const props = defineProps<{ href: string; target?: string }>()
const to = computed(() => (/^https?:/.test(props.href) ? props.href : props.href.replace(/\.md(?=#|$)/, '')))
</script>

<template>
  <NuxtLink :to="to" :external="to.endsWith('.zip')" :target="to.startsWith('http') ? '_blank' : target"><slot /></NuxtLink>
</template>
