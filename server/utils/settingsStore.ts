import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_BRIGHTNESS } from '../../app/utils/brightness'
import type { AppSettings, OnDisplay } from '#shared/types/settings'

const DEFAULTS: AppSettings = {
  onDisplay: { kind: 'unknown' },
  clockBrightness: DEFAULT_BRIGHTNESS
}

/**
 * App-wide settings, persisted as `settings.json` beside the Company data.
 * Missing fields read as their defaults, so new settings need no migration.
 */
export function createSettingsStore(dataDir: string) {
  const settingsFile = join(dataDir, 'settings.json')

  function read(): AppSettings {
    if (!existsSync(settingsFile)) return { ...DEFAULTS }
    const stored = JSON.parse(readFileSync(settingsFile, 'utf-8')) as Partial<AppSettings>
    return { ...DEFAULTS, ...stored }
  }

  function write(settings: AppSettings) {
    mkdirSync(dataDir, { recursive: true })
    writeFileSync(settingsFile, JSON.stringify(settings, null, 2), 'utf-8')
  }

  async function get(): Promise<AppSettings> {
    return read()
  }

  async function update(patch: Partial<AppSettings>): Promise<AppSettings> {
    const updated = { ...read(), ...patch }
    write(updated)
    return updated
  }

  async function setOnDisplay(onDisplay: OnDisplay): Promise<void> {
    await update({ onDisplay })
  }

  /**
   * A Company was deleted: if it was On Display, or a Try's returnTo, the app
   * no longer knows what that is.
   */
  async function forgetCompany(companyId: string): Promise<void> {
    const { onDisplay } = read()
    const isDeleted = (d: OnDisplay) => d.kind === 'company' && d.companyId === companyId
    if (isDeleted(onDisplay)) {
      await setOnDisplay({ kind: 'unknown' })
    } else if (onDisplay.kind === 'try' && isDeleted(onDisplay.returnTo)) {
      await setOnDisplay({ kind: 'try', returnTo: { kind: 'unknown' } })
    }
  }

  return { get, update, setOnDisplay, forgetCompany }
}

export type SettingsStore = ReturnType<typeof createSettingsStore>
