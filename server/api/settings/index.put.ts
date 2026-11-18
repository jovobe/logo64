/**
 * Save app settings. A new Clock Brightness is sent to the device right away
 * while the clock is On Display; if that fails the value stays saved, On Display
 * becomes unknown and the response carries `deviceError` (still 200).
 */
export default defineEventHandler(async (event) => {
  const body = (await readBody<{ clockBrightness?: unknown }>(event)) ?? {}
  const newClockBrightness = parseBrightnessInput(body.clockBrightness, 'clockBrightness')
  let deviceError: string | undefined

  if (newClockBrightness !== undefined) {
    const { clockBrightness, onDisplay } = await settingsStore.update({ clockBrightness: newClockBrightness })
    if (onDisplay.kind === 'clock') {
      try {
        await pixooClient.setBrightness(clockBrightness)
      } catch (error) {
        await settingsStore.setOnDisplay({ kind: 'unknown' })
        deviceError = error instanceof Error ? error.message : 'Device error'
      }
    }
  }

  const settings = await settingsStore.get()
  return deviceError === undefined ? settings : { ...settings, deviceError }
})
