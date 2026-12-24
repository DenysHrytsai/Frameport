<!-- Pill button or link. Dark for the main action, grey for the rest. -->
<script setup lang="ts">
import type { Component } from 'vue'
import { NuxtLink } from '#components'

const props = withDefaults(
  defineProps<{
    to?: string
    variant?: 'solid' | 'surface'
    size?: 'sm' | 'md' | 'lg'
    icon?: Component
    trailingIcon?: Component
  }>(),
  { variant: 'surface', size: 'md' },
)

const VARIANTS = {
  solid: 'bg-zinc-950 text-white hover:bg-ice-300 hover:text-zinc-950',
  surface: 'bg-zinc-100 text-zinc-950 hover:bg-ice-200',
}
const SIZES = {
  sm: 'h-[52px] px-6 text-base gap-2',
  md: 'h-[52px] pl-5 pr-[18px] text-lg gap-2',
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
