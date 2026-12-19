<!-- Pill button or link. Variants and sizes are the button styles of the Figma file. -->
<script setup lang="ts">
import type { Component } from 'vue'
import { NuxtLink } from '#components'

const props = withDefaults(
  defineProps<{
    to?: string
    variant?: 'solid' | 'soft' | 'surface' | 'brand' | 'hero'
    size?: 'sm' | 'md' | 'lg'
    icon?: Component
    trailingIcon?: Component
  }>(),
  { variant: 'soft', size: 'md' },
)

const VARIANTS = {
  solid: 'bg-ice-800 text-ice-50 hover:bg-ice-700',
  soft: 'bg-ice-100 text-ice-800 hover:bg-ice-200',
  surface: 'bg-surface text-ice-800 hover:bg-ice-50',
  brand: 'bg-brand text-ink hover:bg-ice-400',
  hero: 'bg-ice-100 text-ice-900 hover:bg-white',
}
const SIZES = {
  sm: 'h-12 px-6 text-base gap-2',
  md: 'h-12 pl-5 pr-[18px] text-lg gap-2',
  lg: 'h-16 pl-7 pr-8 text-lg gap-3',
}
const external = computed(() => props.to && /^https?:/.test(props.to))
</script>

<template>
  <component
    :is="to ? NuxtLink : 'button'"
    :to="to"
    :target="external ? '_blank' : undefined"
    :type="to ? undefined : 'button'"
    class="group/button inline-flex shrink-0 items-center rounded-full font-medium whitespace-nowrap transition-[background-color,translate] duration-200 active:translate-y-px"
    :class="[VARIANTS[variant], SIZES[size]]"
  >
    <component :is="icon" v-if="icon" class="size-5" aria-hidden="true" />
    <slot />
    <component
      :is="trailingIcon"
      v-if="trailingIcon"
      class="size-[18px] transition-transform duration-200 group-hover/button:translate-x-0.5"
      aria-hidden="true"
    />
  </component>
</template>
