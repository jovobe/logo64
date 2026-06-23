export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const contentType = getHeader(event, 'content-type') ?? ''

  let name: string | undefined
  let bgColor: string | undefined
  let newImageBuffer: Buffer | undefined

  if (contentType.includes('multipart/form-data')) {
    const parts = await readMultipartFormData(event)
    if (!parts) throw createError({ statusCode: 400, message: 'Invalid multipart data' })

    name = parts.find(p => p.name === 'name')?.data.toString('utf8')
    bgColor = parts.find(p => p.name === 'bgColor')?.data.toString('utf8')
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
    const body = await readBody<{ name?: string; bgColor?: string; logoUrl?: string }>(event)
    name = body.name
    bgColor = body.bgColor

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

  if (logoChanged || bgColorChanged) {
    const sourceImage = newImageBuffer ?? (await import('node:fs').then(fs => fs.readFileSync(existing.originalPath ?? existing.logoPath)))
    const effectiveBgColor = bgColor ?? existing.bgColor
    try {
      ;({ thumbnail, pixooHex } = await logoPipeline(sourceImage, effectiveBgColor))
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
    thumbnail,
    pixooHex,
    original: newImageBuffer,
  })

  return updated
})
