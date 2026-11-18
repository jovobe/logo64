export default defineEventHandler(async () => {
  await clearToClock()
  return { success: true }
})
