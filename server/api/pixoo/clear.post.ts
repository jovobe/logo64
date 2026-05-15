export default defineEventHandler(async () => {
  try {
    await pixooClient.clearDisplay()
    return { success: true }
  } catch (error) {
    throw createError({
      statusCode: 502,
      message: error instanceof Error ? error.message : 'Device error'
    })
  }
})
