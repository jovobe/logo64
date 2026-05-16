export interface LetterboxRect {
  x: number
  y: number
  width: number
  height: number
}

export function computeLetterboxRect(
  imageWidth: number,
  imageHeight: number,
  canvasSize: number,
): LetterboxRect {
  const scale = Math.min(canvasSize / imageWidth, canvasSize / imageHeight)
  const width = Math.round(imageWidth * scale)
  const height = Math.round(imageHeight * scale)
  const x = Math.round((canvasSize - width) / 2)
  const y = Math.round((canvasSize - height) / 2)
  return { x, y, width, height }
}
