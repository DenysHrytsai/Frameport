<!-- A pill that opens a list of options. The caller gives the background. The open list looks like the
     site's other menus; a browser without styleable selects shows its own. -->
<script setup lang="ts" generic="T extends string">
import { ChevronDown } from 'lucide-vue-next'

const { align = 'left' } = defineProps<{ label: string; options: { value: T; label: string }[]; align?: 'left' | 'right' }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <label class="relative flex items-center rounded-full text-base font-medium whitespace-nowrap text-zinc-950 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-zinc-950">
    <select v-model="model" :aria-label="label" :class="align" class="h-12 w-full cursor-pointer appearance-none truncate bg-transparent pr-11 pl-5 outline-none">
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <ChevronDown class="pointer-events-none absolute right-4 size-5" aria-hidden="true" />
  </label>
</template>

<style scoped>
@supports (appearance: base-select) {
  select,
  select::picker(select) {
    appearance: base-select;
  }
  select {
    display: flex;
    align-items: center;
  }
  select::picker-icon {
    display: none;
  }
  select::picker(select) {
    /* Opens down, or up where it wouldn't fit; half a screen is always free on one side. */
    position-try: flip-block;
    margin-block: 6px;
    width: max-content;
    min-width: max(224px, anchor-size(width));
    max-width: calc(100vw - 40px);
    overflow-x: hidden;
    max-height: min(420px, 50dvh - 36px);
    padding: 8px;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-card);
    background: var(--color-white);
    box-shadow: var(--shadow-menu);
    scrollbar-width: none;
  }
  .left::picker(select) {
    position-area: block-end span-inline-end;
  }
  .right::picker(select) {
    position-area: block-end span-inline-start;
  }
  option {
    justify-content: space-between;
    gap: 24px;
    padding: 10px 16px;
    border-radius: 999px;
    outline: none;
  }
  option:is(:hover, :focus-visible) {
    background: var(--color-zinc-100);
  }
  option::checkmark {
    order: 1;
  }
}
</style>
