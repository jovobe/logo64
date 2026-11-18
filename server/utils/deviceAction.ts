import type { OnDisplay } from '#shared/types/settings'
import type { CompanyRecord } from './companyStore'
import { pixooClient } from './pixooClient'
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

/** Show: put a saved Company's Logo on the device at its Brightness, and record it On Display. */
export async function showCompany(company: Pick<CompanyRecord, 'id' | 'brightness' | 'pixooHex'>): Promise<void> {
  await runDeviceAction(
    async () => {
      // Brightness first, so the Logo never appears at the previous Company's level.
      await pixooClient.setBrightness(company.brightness)
      await pixooClient.showLogo(company.pixooHex)
    },
    { kind: 'company', companyId: company.id }
  )
}

/** Clear: return the device to its clock, and record the clock On Display. */
export async function clearToClock(): Promise<void> {
  await runDeviceAction(() => pixooClient.clearDisplay(), { kind: 'clock' })
}
