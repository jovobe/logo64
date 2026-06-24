import { readFileSync, existsSync } from 'node:fs'
import sharp from 'sharp'

// Serves the pristine uploaded logo (normalised to PNG) for the edit preview,
// so the canvas can apply the live border/background instead of re-bordering an
// already-baked thumbnail. Falls back to the thumbnail for legacy records that
// never stored an original.
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, message: 'id required' })

  const record = await companyStore.findById(id)
  if (!record) throw createError({ statusCode: 404, message: 'Company not found' })

  const source = record.originalPath && existsSync(record.originalPath)
    ? record.originalPath
    : record.logoPath
  if (!existsSync(source)) throw createError({ statusCode: 404, message: 'Image not found' })

  const png = await sharp(readFileSync(source)).png().toBuffer()

  setHeader(event, 'Content-Type', 'image/png')
  setHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
  return png
})
