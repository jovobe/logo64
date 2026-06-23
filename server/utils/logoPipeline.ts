import sharp from 'sharp'
import { computeLetterboxRect } from '../../app/utils/letterboxRect'

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '')
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}

export async function logoPipeline(
  image: Buffer,
  bgColor: string,
  border = 0,
): Promise<{ thumbnail: Buffer; pixooHex: string }> {
  const bg = hexToRgb(bgColor)

  // Position the logo with the same geometry the canvas preview uses, so the
  // device output and the preview can never drift apart.
  const meta = await sharp(image).metadata()
  const rect = computeLetterboxRect(meta.width ?? 64, meta.height ?? 64, 64, border)

  const resized = await sharp(image)
    .resize(rect.width, rect.height, { fit: 'fill' })
    .toBuffer()

  const raw = await sharp({ create: { width: 64, height: 64, channels: 3, background: bg } })
    .composite([{ input: resized, left: rect.x, top: rect.y }])
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const thumbnail = await sharp(raw.data, { raw: { width: 64, height: 64, channels: 3 } })
    .png()
    .toBuffer()

  const pixooHex = Buffer.from(raw.data).toString('hex')

  return { thumbnail, pixooHex }
}
