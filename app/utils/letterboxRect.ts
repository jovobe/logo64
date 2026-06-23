export interface LetterboxRect {
  x: number
  y: number
  width: number
  height: number
}

export const MAX_BORDER = 24

/** The Pixoo panel is a fixed 64×64 grid. */
export const PANEL_SIZE = 64

export function clampBorder(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(MAX_BORDER, Math.max(0, Math.round(value)))
}

export function computeLetterboxRect(
  imageWidth: number,
  imageHeight: number,
  canvasSize: number,
  border = 0,
): LetterboxRect {
  const inner = canvasSize - 2 * border
  const scale = Math.min(inner / imageWidth, inner / imageHeight)
  const width = Math.round(imageWidth * scale)
  const height = Math.round(imageHeight * scale)
  const x = border + Math.round((inner - width) / 2)
  const y = border + Math.round((inner - height) / 2)
  return { x, y, width, height }
}

/**
 * Position a logo on the fixed 64×64 Pixoo panel for a given border.
 *
 * This is the single seam shared by the canvas preview (client) and the
 * server logo pipeline, so the preview and the device output cannot drift.
 */
export function computeLogoRect(
  imageWidth: number,
  imageHeight: number,
  border = 0,
): LetterboxRect {
  return computeLetterboxRect(imageWidth, imageHeight, PANEL_SIZE, clampBorder(border))
}
