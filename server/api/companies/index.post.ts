import { clampBorder } from '../../../app/utils/letterboxRect'
import { clampBrightness, DEFAULT_BRIGHTNESS } from '../../../app/utils/brightness'

export default defineEventHandler(async (event) => {
  const contentType = getHeader(event, 'content-type') ?? ''

  let name: string | undefined
  let bgColor: string | undefined
  let border = 0
  let brightness = DEFAULT_BRIGHTNESS
  let imageBuffer: Buffer

  if (contentType.includes('multipart/form-data')) {
    const parts = await readMultipartFormData(event)
    if (!parts) throw createError({ statusCode: 400, message: 'Invalid multipart data' })

    name = parts.find(p => p.name === 'name')?.data.toString('utf8')
    bgColor = parts.find(p => p.name === 'bgColor')?.data.toString('utf8')
    border = clampBorder(Number(parts.find(p => p.name === 'border')?.data.toString('utf8')))
    const brightnessRaw = parts.find(p => p.name === 'brightness')?.data.toString('utf8')
    if (brightnessRaw !== undefined) brightness = clampBrightness(Number(brightnessRaw))
    const filePart = parts.find(p => p.name === 'logo')

    if (!name?.trim()) throw createError({ statusCode: 400, message: 'name is required' })
    if (!filePart) throw createError({ statusCode: 400, message: 'logo file is required' })

    try {
      assertLogoMimeType(filePart.type ?? '')
    } catch (err) {
      throw createError({
        statusCode: 422,
        message: err instanceof Error ? err.message : String(err)
      })
    }

    imageBuffer = Buffer.from(filePart.data)
  } else {
    const body = await readBody<{ name?: string, logoUrl?: string, bgColor?: string, border?: number, brightness?: number }>(event)

    name = body.name
    bgColor = body.bgColor
    border = clampBorder(Number(body.border))
    if (body.brightness !== undefined) brightness = clampBrightness(Number(body.brightness))

    if (!name?.trim()) throw createError({ statusCode: 400, message: 'name is required' })
    if (!body.logoUrl?.trim()) throw createError({ statusCode: 400, message: 'logoUrl is required' })

    try {
      const res = await fetch(body.logoUrl)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      imageBuffer = Buffer.from(await res.arrayBuffer())
    } catch (err) {
      throw createError({
        statusCode: 422,
        message: `Could not fetch image: ${err instanceof Error ? err.message : String(err)}`
      })
    }
  }

  let thumbnail: Buffer
  let pixooHex: string
  try {
    ;({ thumbnail, pixooHex } = await logoPipeline(imageBuffer, bgColor ?? '#000000', border))
  } catch (err) {
    throw createError({
      statusCode: 422,
      message: `Image processing failed: ${err instanceof Error ? err.message : String(err)}`
    })
  }

  const record = await companyStore.create({
    name: name!.trim(),
    bgColor: bgColor ?? '#000000',
    border,
    brightness,
    thumbnail,
    pixooHex,
    original: imageBuffer
  })

  return record
})
