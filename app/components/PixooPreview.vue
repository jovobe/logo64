<script setup lang="ts">
import { computeLogoRect } from '../utils/letterboxRect'

const props = defineProps<{
  logoSrc: string | null
  bgColor: string
  border?: number
}>()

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
  <div class="flex flex-col items-center gap-1">
    <canvas
      ref="canvasRef"
      width="64"
      height="64"
      class="rounded border border-default"
      style="image-rendering: pixelated; width: 192px; height: 192px;"
    />
    <p class="text-xs text-muted">
      64×64 Pixoo preview
    </p>
  </div>
</template>
