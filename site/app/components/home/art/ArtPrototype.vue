<!-- A button with its hover glow, an overlay menu and a cursor that moves onto the button
     when the card is hovered. -->
<template>
  <div class="absolute top-[230px] left-[250px] h-[290px] w-[200px] rounded-panel border border-line-strong bg-surface transition-transform duration-500 ease-out-soft group-hover:-translate-x-4">
    <span class="absolute top-8 left-7 h-2.5 w-[120px] rounded-full bg-line-strong" />
    <span class="absolute top-[60px] left-7 h-2.5 w-[90px] rounded-full bg-line-strong" />
    <span class="absolute top-[88px] left-7 h-2.5 w-[104px] rounded-full bg-line-strong" />
  </div>

  <span class="absolute top-[250px] left-24 size-2.5 rounded-full bg-brand/70" />
  <span class="absolute top-[300px] left-[205px] size-2 rounded-full bg-brand/70" />
  <span class="absolute top-[470px] left-[140px] size-3 rounded-full bg-brand/70" />

  <span
    class="absolute top-[330px] left-[60px] flex h-14 items-center rounded-full bg-brand px-[26px] text-lg font-medium text-ink shadow-glow transition-[background-color,scale] duration-300 group-hover:scale-105 group-hover:bg-ice-400"
  >
    Shop now
  </span>
  <svg
    class="absolute top-[370px] left-[170px] size-[34px] transition-transform duration-500 ease-out-soft group-hover:-translate-x-6 group-hover:-translate-y-5"
    viewBox="0 0 34 34"
    fill="none"
  >
    <path d="M5.667 4.25 15.867 29.183 19.267 19.125 29.325 15.725 5.667 4.25Z" fill="#fafafa" stroke="#111113" stroke-width="1.983" stroke-linejoin="round" />
  </svg>
  <span class="absolute top-[430px] left-[60px] font-mono text-sm text-code-tag">hover:</span>
</template>
