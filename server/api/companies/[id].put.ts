export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const { name, bgColor, border, brightness, image: newImageBuffer } = await readCompanyInput(event)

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
    let sourceImage: Buffer
    if (newImageBuffer) {
      sourceImage = newImageBuffer
    } else {
      const source = readCompanySource(existing)
      sourceImage = source.image
      // Legacy record with no stored original (created before originals were
      // persisted). Reprocessing from the baked thumbnail would compound the
      // letterboxing on every border/bg edit and could never restore full size.
      // Adopt the current thumbnail as the original and persist it, so this and
      // future edits reprocess from a stable source instead.
      if (source.isLegacyThumbnail) originalToPersist = sourceImage
    }

    const effectiveBgColor = bgColor ?? existing.bgColor
    const effectiveBorder = border ?? existing.border
    ;({ thumbnail, pixooHex } = await renderLogo(sourceImage, effectiveBgColor, effectiveBorder))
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
