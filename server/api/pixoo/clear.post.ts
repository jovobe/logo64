export default defineEventHandler(async () => {
  const { clockBrightness } = await settingsStore.get()
  await runDeviceAction(
    async () => {
      // Brightness first, so the clock never appears at the last Company's level.
      await pixooClient.setBrightness(clockBrightness)
      await pixooClient.clearDisplay()
    },
    { kind: 'clock' }
  )
  return { success: true }
})
