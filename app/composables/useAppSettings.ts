import type { AppSettings } from '#shared/types/settings'

const KEY = 'app-settings'

/** App-wide settings (On Display, …), shared by every component that calls this. */
export function useAppSettings() {
  return useFetch<AppSettings>('/api/settings', { key: KEY })
}

/** Re-read app settings after a device action or a change that may move On Display. */
export function refreshAppSettings() {
  return refreshNuxtData(KEY)
}
