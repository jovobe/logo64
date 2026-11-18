import { clampBrightness } from '../../../app/utils/brightness'

/**
 * Save app settings. A new Clock Brightness is sent to the device right away
 * while the clock is On Display; if that fails the value stays saved, On Display
 * becomes unknown and the response carries `deviceError` (still 200).
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ clockBrightness?: number }>(event)
  let deviceError: string | undefined

  if (body.clockBrightness !== undefined) {
    const { clockBrightness, onDisplay } = await settingsStore.update({
      clockBrightness: clampBrightness(Number(body.clockBrightness))
    })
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
