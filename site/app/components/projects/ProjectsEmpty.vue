<!-- No projects yet, and the way to the first one. -->
<template>
  <div class="flex flex-col items-center gap-7 pt-[130px]">
    <div class="flex flex-col items-center gap-2.5 text-center">
      <h2 class="text-[32px] leading-[38px] font-medium tracking-[-0.02em] text-ice-950">No projects yet</h2>
      <p class="w-[460px] text-ink-muted">In the Figma plugin, turn on Save to My projects and press Export code. The export shows up here.</p>
    </div>
    <div class="flex gap-2.5">
      <UiButton :to="PLUGIN_URL" variant="solid" size="sm">Install for Figma</UiButton>
      <UiButton to="/docs/first-export" size="sm" class="border border-line">Read the guide</UiButton>
    </div>
  </div>
</template>
