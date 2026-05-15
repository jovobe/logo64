import sharp from 'sharp'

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
): Promise<{ thumbnail: Buffer; pixooHex: string }> {
  const bg = hexToRgb(bgColor)

  const raw = await sharp(image)
    .resize(64, 64, { fit: 'contain', background: { ...bg, alpha: 1 } })
    .flatten({ background: bg })
    .raw()
    .toBuffer({ resolveWithObject: true })

  const thumbnail = await sharp(raw.data, { raw: { width: 64, height: 64, channels: 3 } })
    .png()
    .toBuffer()

  const pixooHex = Buffer.from(raw.data).toString('hex')

  return { thumbnail, pixooHex }
}
