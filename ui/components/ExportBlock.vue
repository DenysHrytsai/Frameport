<script setup lang="ts">
import { computed } from "vue";
import type { Summary } from "../../src/core/messages.ts";

const props = defineProps<{
  busy: boolean;
  progress: string;
  status: string;
  summary: Summary | null;
  issues: number;
}>();
defineEmits<{ export: [] }>();

// "Exporting images 12/81…" -> 15%
const percent = computed(() => {
  const m = /(\d+)\/(\d+)/.exec(props.progress);
  return m
    ? Math.round((Number(m[1]) / Math.max(1, Number(m[2]))) * 100)
    : null;
});

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const line = computed(() => {
  if (props.status) return props.status;
  if (!props.summary) return "Nothing to export on this page yet.";
  const parts = [plural(props.summary.pages, "page")];
  if (props.summary.overlays)
    parts.push(plural(props.summary.overlays, "overlay"));
  if (props.issues) parts.push(plural(props.issues, "issue"));
  return parts.join(" · ");
});
</script>

<template>
  <section class="px-4 pt-1 pb-3">
    <button
      type="button"
      class="relative h-8 w-full cursor-pointer overflow-hidden rounded-[5px] bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-default"
      :disabled="busy || !summary"
      :class="{ 'opacity-40': !summary && !busy }"
      @click="$emit('export')"
    >
      <span
        v-if="busy && percent !== null"
        class="absolute inset-y-0 left-0 bg-white/20 transition-[width] duration-150"
        :style="{ width: `${percent}%` }"
      />
      <span class="relative">{{
        busy ? progress || "Exporting…" : "Export project"
      }}</span>
    </button>
    <p class="mt-2 truncate text-center text-fg-secondary">{{ line }}</p>
  </section>
</template>
