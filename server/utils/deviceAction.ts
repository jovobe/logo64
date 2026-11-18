import type { OnDisplay } from '#shared/types/settings'
import type { CompanyRecord } from './companyStore'
import { settingsStore } from './defaultStore'
import { pixooClient } from './pixooClient'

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
    throw createError({ statusCode: 502, message: deviceErrorMessage(error) })
  }
  await settingsStore.setOnDisplay(onSuccess)
}

/**
 * The Show sequence for a Company or a Try: its Brightness, then its Logo. On
 * success `onDisplay` is On Display.
 */
export async function runShowSequence(logo: Pick<CompanyRecord, 'brightness' | 'pixooHex'>, onDisplay: OnDisplay): Promise<void> {
  await runDeviceAction(
    async () => {
      // Brightness first, so the Logo never appears at the previous Company's level.
      await pixooClient.setBrightness(logo.brightness)
      await pixooClient.showLogo(logo.pixooHex)
    },
    onDisplay
  )
}

/** Show a Company: its Brightness, then its Logo. On success it is On Display. */
export async function showCompany(company: Pick<CompanyRecord, 'id' | 'brightness' | 'pixooHex'>): Promise<void> {
  await runShowSequence(company, { kind: 'company', companyId: company.id })
}

/** Clear: the Clock Brightness, then the clock. On success the clock is On Display. */
export async function clearToClock(): Promise<void> {
  const { clockBrightness } = await settingsStore.get()
  await runDeviceAction(
    async () => {
      // Brightness first, so the clock never appears at the last Company's level.
      await pixooClient.setBrightness(clockBrightness)
      await pixooClient.clearDisplay()
    },
    { kind: 'clock' }
  )
}
