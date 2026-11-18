export default defineEventHandler(async (event) => {
  const { companyId } = await readBody<{ companyId?: string }>(event)

  if (!companyId) {
    throw createError({ statusCode: 400, message: 'companyId is required' })
  }

  const company = await companyStore.findById(companyId)
  if (!company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }

  try {
    // Brightness first, so the Logo never appears at the previous Company's level.
    await pixooClient.setBrightness(company.brightness)
    await pixooClient.showLogo(company.pixooHex)
    return { success: true }
  } catch (error) {
    throw createError({
      statusCode: 502,
      message: error instanceof Error ? error.message : 'Device error'
    })
  }
})
