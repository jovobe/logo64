<script setup lang="ts">
// The logo64 mark: a 3×3 pixel grid whose lit cells form an "L".
// Same geometry as scripts/generate-icons.ts, which renders the favicons.
const LIT = new Set(['0,0', '0,1', '0,2', '1,2', '2,2'])
const cells = [0, 1, 2].flatMap(row => [0, 1, 2].map(col => ({
  x: col * 7,
  y: row * 7,
  lit: LIT.has(`${col},${row}`)
})))
</script>

<template>
  <div class="flex items-center gap-2.5 select-none">
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        v-for="cell in cells"
        :key="`${cell.x},${cell.y}`"
        :x="cell.x"
        :y="cell.y"
        width="6"
        height="6"
        rx="1.2"
        fill="var(--ui-primary)"
        :fill-opacity="cell.lit ? 1 : 0.3"
      />
    </svg>
    <span class="font-semibold text-[15px] tracking-tight">logo64</span>
  </div>
</template>
