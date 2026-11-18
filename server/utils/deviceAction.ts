import type { OnDisplay } from '#shared/types/settings'
import { settingsStore } from './defaultStore'

/**
 * Run a device action's commands, then record what is On Display.
 * On Display changes only after every command succeeds; any device failure
 * sets it to unknown and maps to 502.
 */
export async function runDeviceAction(commands: () => Promise<unknown>, onSuccess: OnDisplay): Promise<void> {
  try {
    await commands()
  } catch (error) {
    await settingsStore.setOnDisplay({ kind: 'unknown' })
    throw createError({
      statusCode: 502,
      message: error instanceof Error ? error.message : 'Device error'
    })
  }
  await settingsStore.setOnDisplay(onSuccess)
}
