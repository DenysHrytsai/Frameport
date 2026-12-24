<script setup lang="ts">
// Button from the design system: Primary / Secondary / Ghost, Panel (32px) or Site (44px). With href it is a link.
withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'ghost'; size?: 'panel' | 'site'; href?: string }>(), {
  variant: 'primary',
  size: 'panel',
})

const VARIANTS = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover',
  secondary: 'border border-line-strong bg-surface text-fg hover:bg-hover',
  ghost: 'text-fg-secondary hover:bg-hover',
}
</script>

<template>
  <component
    :is="href ? 'a' : 'button'"
    :type="href ? undefined : 'button'"
    :href="href"
    :target="href ? '_blank' : undefined"
    :rel="href ? 'noopener noreferrer' : undefined"
    class="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-default disabled:opacity-50"
    :class="[size === 'site' ? 'h-11 gap-2 px-5 text-label [&_svg]:size-[18px]' : 'h-8 gap-1 px-3 text-body [&_svg]:size-4', VARIANTS[variant]]"
  >
    <slot />
  </component>
</template>
