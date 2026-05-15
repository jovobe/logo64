import { readFileSync, existsSync } from 'node:fs'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, message: 'id required' })

  const record = await companyStore.findById(id)
  if (!record) throw createError({ statusCode: 404, message: 'Company not found' })
  if (!existsSync(record.logoPath)) throw createError({ statusCode: 404, message: 'Thumbnail not found' })

  setHeader(event, 'Content-Type', 'image/png')
  setHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
  return readFileSync(record.logoPath)
})
