<!-- A frame with nothing drawn in it yet, named like a layer in Figma. Placed by whoever draws it. -->
<script setup lang="ts">
defineProps<{ name?: string }>()
</script>

<template>
  <div class="text-zinc-950">
    <p v-if="name" class="absolute bottom-full left-0 max-w-full truncate pb-2 text-base font-medium">{{ name }}</p>
    <svg class="absolute inset-0 size-full overflow-visible fill-white stroke-current stroke-2" aria-hidden="true">
      <rect width="100%" height="100%" stroke-dasharray="9 7" />
    </svg>
    <slot />
  </div>
</template>
