export default defineEventHandler(async () => {
  await runDeviceAction(() => pixooClient.clearDisplay(), { kind: 'clock' })
  return { success: true }
})
