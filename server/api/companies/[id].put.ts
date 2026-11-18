import { clampBorder } from '../../../app/utils/letterboxRect'
import { clampBrightness } from '../../../app/utils/brightness'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const contentType = getHeader(event, 'content-type') ?? ''

  let name: string | undefined
  let bgColor: string | undefined
  let border: number | undefined
  let brightness: number | undefined
  let newImageBuffer: Buffer | undefined

  if (contentType.includes('multipart/form-data')) {
    const parts = await readMultipartFormData(event)
    if (!parts) throw createError({ statusCode: 400, message: 'Invalid multipart data' })

    name = parts.find(p => p.name === 'name')?.data.toString('utf8')
    bgColor = parts.find(p => p.name === 'bgColor')?.data.toString('utf8')
    const borderRaw = parts.find(p => p.name === 'border')?.data.toString('utf8')
    if (borderRaw !== undefined) border = clampBorder(Number(borderRaw))
    const brightnessRaw = parts.find(p => p.name === 'brightness')?.data.toString('utf8')
    if (brightnessRaw !== undefined) brightness = clampBrightness(Number(brightnessRaw))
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
    const body = await readBody<{ name?: string, bgColor?: string, border?: number, brightness?: number, logoUrl?: string }>(event)
    name = body.name
    bgColor = body.bgColor
    if (body.border !== undefined) border = clampBorder(Number(body.border))
    if (body.brightness !== undefined) brightness = clampBrightness(Number(body.brightness))

    if (body.logoUrl?.trim()) {
      try {
        const res = await fetch(body.logoUrl)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        newImageBuffer = Buffer.from(await res.arrayBuffer())
      } catch (err) {
        throw createError({
          statusCode: 422,
          message: `Could not fetch image: ${err instanceof Error ? err.message : String(err)}`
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
  // Original to persist: a freshly uploaded image, or a backfill for legacy
  // records that never stored one (see below).
  let originalToPersist: Buffer | undefined = newImageBuffer

  // Brightness is a property of the device, not of the Logo's pixels, so it never
  // triggers reprocessing.
  const logoChanged = !!newImageBuffer
  const bgColorChanged = bgColor !== undefined && bgColor !== existing.bgColor
  const borderChanged = border !== undefined && border !== existing.border

  if (logoChanged || bgColorChanged || borderChanged) {
    const { existsSync, readFileSync } = await import('node:fs')

    let sourceImage: Buffer
    if (newImageBuffer) {
      sourceImage = newImageBuffer
    } else if (existing.originalPath && existsSync(existing.originalPath)) {
      sourceImage = readFileSync(existing.originalPath)
    } else {
      // Legacy record with no stored original (created before originals were
      // persisted). Reprocessing from the baked thumbnail would compound the
      // letterboxing on every border/bg edit and could never restore full size.
      // Adopt the current thumbnail as the original and persist it, so this and
      // future edits reprocess from a stable source instead.
      sourceImage = readFileSync(existing.logoPath)
      originalToPersist = sourceImage
    }

    const effectiveBgColor = bgColor ?? existing.bgColor
    const effectiveBorder = border ?? existing.border
    try {
      ;({ thumbnail, pixooHex } = await logoPipeline(sourceImage, effectiveBgColor, effectiveBorder))
    } catch (err) {
      throw createError({
        statusCode: 422,
        message: `Image processing failed: ${err instanceof Error ? err.message : String(err)}`
      })
    }
  }

  const updated = await companyStore.update(id, {
    name: name?.trim(),
    bgColor,
    border,
    brightness,
    thumbnail,
    pixooHex,
    original: originalToPersist
  })

  // Saving the Company that is On Display re-Shows it, so the edits reach the
  // device. The save stands on its own: a failed re-Show is reported, not thrown.
  const { onDisplay } = await settingsStore.get()
  if (updated && onDisplay.kind === 'company' && onDisplay.companyId === id) {
    try {
      await showCompany(updated)
    } catch (err) {
      return { ...updated, deviceError: err instanceof Error ? err.message : 'Device error' }
    }
  }

  return updated
})
