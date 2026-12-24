<!-- Figma's selection: an outline with a handle on each corner. Placed and colored by whoever draws it. -->
<template>
  <div class="selection" aria-hidden="true"><i /><i /><i /><i /><slot /></div>
</template>

<style scoped>
.selection {
  position: absolute;
  border: 2px solid currentColor;
  pointer-events: none;
}

i {
  position: absolute;
  width: 12px;
  height: 12px;
  border: 2px solid currentColor;
  background: var(--color-white);
}

i:nth-child(-n + 2) {
  top: -7px;
}
i:nth-child(n + 3) {
  bottom: -7px;
}
i:nth-child(odd) {
  left: -7px;
}
i:nth-child(even) {
  right: -7px;
}
</style>
