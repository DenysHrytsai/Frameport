<!-- An input:email layer as the form field it becomes, with a blinking caret. -->
<template>
  <div class="absolute top-[260px] left-9 flex h-14 w-[340px] items-center rounded-tile bg-ice-50/12 px-5">
    <span class="caret mr-0.5 h-5 w-0.5 bg-ice-100" />
    <span class="text-ice-100/70">you@example.com</span>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .caret {
    animation: blink 1.1s steps(1) infinite;
  }
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}
</style>
