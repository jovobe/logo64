<script setup lang="ts">
import { computeLogoRect } from '../utils/letterboxRect'

const props = withDefaults(defineProps<{
  logoSrc: string | null
  bgColor: string
  border?: number
  /** Status label shown beneath the panel. */
  label?: string
}>(), {
  border: 0,
  label: 'Live · 64×64',
})

const canvasRef = ref<HTMLCanvasElement | null>(null)
let pendingSrc: string | null = null

function render() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')!
  const src = props.logoSrc

  ctx.fillStyle = props.bgColor
  ctx.fillRect(0, 0, 64, 64)

  if (!src) return

  pendingSrc = src
  const img = new Image()
  img.onload = () => {
    if (pendingSrc !== src) return
    const rect = computeLogoRect(img.naturalWidth, img.naturalHeight, props.border ?? 0)
    ctx.fillStyle = props.bgColor
    ctx.fillRect(0, 0, 64, 64)
    ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height)
  }
  img.src = src
}

watch(() => [props.logoSrc, props.bgColor, props.border], render)
onMounted(render)
</script>

<template>
  <!-- The preview is dressed as the Pixoo panel itself: a dark bezel wrapping
       the pixel canvas, so the form always shows the physical thing it edits. -->
  <div class="flex flex-col items-center gap-2.5">
    <div class="relative rounded-[1.25rem] bg-gradient-to-b from-[#1c2030] to-[#0a0c12] p-3 shadow-xl ring-1 ring-white/10">
      <div class="relative overflow-hidden rounded-lg ring-1 ring-black/50">
        <canvas
          ref="canvasRef"
          width="64"
          height="64"
          class="block size-44"
          style="image-rendering: pixelated;"
        />
        <!-- Faint top-left glass highlight to read as a lit screen. -->
        <div class="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/12 to-transparent mix-blend-overlay" />
      </div>

      <div class="mt-2.5 flex items-center justify-center gap-1.5">
        <span class="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_var(--color-emerald-400)]" />
        <span class="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">{{ label }}</span>
      </div>
    </div>
  </div>
</template>
