function clampCell(value: number, size: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(size - 1, Math.max(0, Math.floor(value)))
}

/**
 * Maps a pointer offset within the displayed canvas (CSS pixels relative to the
 * canvas element) onto the intrinsic grid cell it falls in. The canvas is
 * displayed scaled, so offsets are converted by the display→intrinsic ratio and
 * clamped into `[0, size-1]` on each axis.
 */
export function pointerToCanvasCoord(params: {
  offsetX: number
  offsetY: number
  rectWidth: number
  rectHeight: number
  canvasWidth?: number
  canvasHeight?: number
}): { x: number, y: number } {
  const { offsetX, offsetY, rectWidth, rectHeight, canvasWidth = 64, canvasHeight = 64 } = params
  return {
    x: clampCell((offsetX / rectWidth) * canvasWidth, canvasWidth),
    y: clampCell((offsetY / rectHeight) * canvasHeight, canvasHeight)
  }
}

function toHex(n: number): string {
  return n.toString(16).padStart(2, '0')
}

/**
 * Returns the lowercase `#rrggbb` color of the pixel at the given canvas
 * coordinate, or `null` for a (near-)transparent pixel. The alpha threshold
 * matches `extractBgColor`, which excludes pixels with alpha `< 50`.
 */
export function hexAtCoordinate(imageData: ImageData, x: number, y: number): string | null {
  const { data, width } = imageData
  const idx = (y * width + x) * 4
  if (data[idx + 3]! < 50) return null
  return `#${toHex(data[idx]!)}${toHex(data[idx + 1]!)}${toHex(data[idx + 2]!)}`
}
