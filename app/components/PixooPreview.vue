<script setup lang="ts">
import { computeLogoRect } from '../utils/letterboxRect'
import { hexAtCoordinate, pointerToCanvasCoord } from '../utils/pickColor'

const props = withDefaults(defineProps<{
  logoSrc: string | null
  bgColor: string
  border?: number
  /** Status label shown beneath the panel. */
  label?: string
  /**
   * Opt-in pick mode. When `true` the panel is armed as an eyedropper: the
   * cursor becomes a crosshair, a live swatch + hex follows the pointer, and a
   * click/tap commits the pixel color. Off by default — the preview stays a
   * passive panel preview.
   */
  armed?: boolean
}>(), {
  border: 0,
  label: 'Live · 64×64',
  armed: false
})

const emit = defineEmits<{
  /** Two-way `armed` binding; emitted false after a pick or Esc cancel. */
  'update:armed': [boolean]
  /** The picked pixel color as a `#rrggbb` hex string. */
  'pick': [string]
  /** Whether the canvas is tainted (cross-origin, unreadable → can't pick). */
  'taint': [boolean]
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let pendingSrc: string | null = null

const tainted = ref(false)
const hoverHex = ref<string | null>(null)
const chipRef = ref<HTMLElement | null>(null)
// Top-left position of the hover chip, already flipped/clamped to stay inside.
const hoverX = ref(0)
const hoverY = ref(0)

/** Probe whether the live canvas can be read; report taint state to the parent. */
function checkTaint() {
  const canvas = canvasRef.value
  if (!canvas) return
  try {
    canvas.getContext('2d')!.getImageData(0, 0, 1, 1)
    tainted.value = false
  } catch {
    tainted.value = true
  }
  emit('taint', tainted.value)
}

function render() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')!
  const src = props.logoSrc

  ctx.fillStyle = props.bgColor
  ctx.fillRect(0, 0, 64, 64)

  if (!src) {
    checkTaint()
    return
  }

  pendingSrc = src
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    if (pendingSrc !== src) return
    const rect = computeLogoRect(img.naturalWidth, img.naturalHeight, props.border ?? 0)
    ctx.fillStyle = props.bgColor
    ctx.fillRect(0, 0, 64, 64)
    ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height)
    checkTaint()
  }
  img.src = src
}

/** Read the `#rrggbb` color under a pointer event, or null if unreadable. */
function colorAt(event: PointerEvent | MouseEvent): string | null {
  const canvas = canvasRef.value
  if (!canvas) return null
  const r = canvas.getBoundingClientRect()
  const coord = pointerToCanvasCoord({
    offsetX: event.clientX - r.left,
    offsetY: event.clientY - r.top,
    rectWidth: r.width,
    rectHeight: r.height
  })
  try {
    const data = canvas.getContext('2d')!.getImageData(coord.x, coord.y, 1, 1)
    return hexAtCoordinate(data, 0, 0)
  } catch {
    return null
  }
}

function onPointerMove(event: PointerEvent) {
  if (!props.armed) return
  const canvas = canvasRef.value
  if (!canvas) return
  const r = canvas.getBoundingClientRect()
  const cursorX = event.clientX - r.left
  const cursorY = event.clientY - r.top
  hoverHex.value = colorAt(event)

  // Place the chip offset from the cursor, but flip to the inside whenever the
  // default side would run past the canvas edge, then clamp so it's never
  // clipped by the panel's overflow-hidden bezel.
  const gap = 14
  const chip = chipRef.value
  const cw = chip?.offsetWidth ?? 80
  const ch = chip?.offsetHeight ?? 26
  const right = cursorX + gap
  const below = cursorY + gap
  hoverX.value = Math.max(0, Math.min(
    right + cw <= r.width ? right : cursorX - gap - cw,
    r.width - cw
  ))
  hoverY.value = Math.max(0, Math.min(
    below + ch <= r.height ? below : cursorY - gap - ch,
    r.height - ch
  ))
}

function onPointerLeave() {
  hoverHex.value = null
}

function onCanvasClick(event: MouseEvent) {
  if (!props.armed) return
  const hex = colorAt(event)
  if (hex) emit('pick', hex)
  hoverHex.value = null
  emit('update:armed', false)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.armed) {
    // Consume Esc so it cancels pick mode instead of bubbling up and closing
    // the surrounding modal. Capture-phase + stopImmediatePropagation gets us
    // ahead of the modal's own Escape-to-close handler.
    event.preventDefault()
    event.stopImmediatePropagation()
    emit('update:armed', false)
  }
}

watch(() => [props.logoSrc, props.bgColor, props.border], render)
watch(() => props.armed, (val) => {
  if (!val) hoverHex.value = null
})
onMounted(() => {
  render()
  window.addEventListener('keydown', onKeydown, true)
})
onUnmounted(() => window.removeEventListener('keydown', onKeydown, true))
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
          :class="armed ? 'cursor-crosshair' : ''"
          style="image-rendering: pixelated;"
          @pointermove="onPointerMove"
          @pointerleave="onPointerLeave"
          @click="onCanvasClick"
        />
        <!-- Faint top-left glass highlight to read as a lit screen. -->
        <div class="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/12 to-transparent mix-blend-overlay" />

        <!-- Live pick affordances, only while armed. -->
        <template v-if="armed">
          <div class="pointer-events-none absolute inset-x-0 top-0 bg-black/55 px-2 py-1 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-white/85">
            Click to pick · Esc to cancel
          </div>
          <div
            v-if="hoverHex"
            ref="chipRef"
            class="pointer-events-none absolute z-10 flex items-center gap-1.5 rounded-md bg-black/80 px-1.5 py-1 ring-1 ring-white/20"
            :style="{ left: `${hoverX}px`, top: `${hoverY}px` }"
          >
            <span
              class="size-4 rounded-sm ring-1 ring-white/40"
              :style="{ backgroundColor: hoverHex }"
            />
            <span class="font-mono text-[10px] uppercase text-white/90">{{ hoverHex }}</span>
          </div>
        </template>
      </div>

      <div class="mt-2.5 flex items-center justify-center gap-1.5">
        <span class="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_var(--color-emerald-400)]" />
        <span class="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">{{ label }}</span>
      </div>
    </div>
  </div>
</template>
