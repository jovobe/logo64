import { clampBorder } from '../../../app/utils/letterboxRect'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const contentType = getHeader(event, 'content-type') ?? ''

  let name: string | undefined
  let bgColor: string | undefined
  let border: number | undefined
  let newImageBuffer: Buffer | undefined

  if (contentType.includes('multipart/form-data')) {
    const parts = await readMultipartFormData(event)
    if (!parts) throw createError({ statusCode: 400, message: 'Invalid multipart data' })

    name = parts.find(p => p.name === 'name')?.data.toString('utf8')
    bgColor = parts.find(p => p.name === 'bgColor')?.data.toString('utf8')
    const borderRaw = parts.find(p => p.name === 'border')?.data.toString('utf8')
    if (borderRaw !== undefined) border = clampBorder(Number(borderRaw))
    const filePart = parts.find(p => p.name === 'logo')

    if (filePart) {
      try {
        assertLogoMimeType(filePart.type ?? '')
      } catch (err) {
        throw createError({ statusCode: 422, message: err instanceof Error ? err.message : String(err) })
      }
      newImageBuffer = Buffer.from(filePart.data)
    }
  } else {
    const body = await readBody<{ name?: string; bgColor?: string; border?: number; logoUrl?: string }>(event)
    name = body.name
    bgColor = body.bgColor
    if (body.border !== undefined) border = clampBorder(Number(body.border))

    if (body.logoUrl?.trim()) {
      try {
        const res = await fetch(body.logoUrl)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        newImageBuffer = Buffer.from(await res.arrayBuffer())
      } catch (err) {
        throw createError({
          statusCode: 422,
          message: `Could not fetch image: ${err instanceof Error ? err.message : String(err)}`,
        })
      }
    }
  }

  const existing = await companyStore.findById(id)
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }

  let thumbnail: Buffer | undefined
  let pixooHex: string | undefined

  const logoChanged = !!newImageBuffer
  const bgColorChanged = bgColor !== undefined && bgColor !== existing.bgColor
  const borderChanged = border !== undefined && border !== existing.border

  if (logoChanged || bgColorChanged || borderChanged) {
    const sourceImage = newImageBuffer ?? (await import('node:fs').then(fs => fs.readFileSync(existing.originalPath ?? existing.logoPath)))
    const effectiveBgColor = bgColor ?? existing.bgColor
    const effectiveBorder = border ?? existing.border
    try {
      ;({ thumbnail, pixooHex } = await logoPipeline(sourceImage, effectiveBgColor, effectiveBorder))
    } catch (err) {
      throw createError({
        statusCode: 422,
        message: `Image processing failed: ${err instanceof Error ? err.message : String(err)}`,
      })
    }
  }

  const updated = await companyStore.update(id, {
    name: name?.trim(),
    bgColor,
    border,
    thumbnail,
    pixooHex,
    original: newImageBuffer,
  })

  return updated
})
