import { DEFAULT_BRIGHTNESS } from '../../../app/utils/brightness'

export default defineEventHandler(async (event) => {
  const input = await readCompanyInput(event)

  if (!input.name?.trim()) throw createError({ statusCode: 400, message: 'name is required' })
  if (!input.image) {
    throw createError({ statusCode: 400, message: input.multipart ? 'logo file is required' : 'logoUrl is required' })
  }

  const bgColor = input.bgColor ?? '#000000'
  const border = input.border ?? 0
  const { thumbnail, pixooHex } = await renderLogo(input.image, bgColor, border)

  return companyStore.create({
    name: input.name.trim(),
    bgColor,
    border,
    brightness: input.brightness ?? DEFAULT_BRIGHTNESS,
    thumbnail,
    pixooHex,
    original: input.image
  })
})
