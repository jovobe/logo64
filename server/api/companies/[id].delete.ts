export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!

  const removed = await companyStore.remove(id)
  if (!removed) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }
  await settingsStore.forgetCompany(id)

  return { success: true }
})
