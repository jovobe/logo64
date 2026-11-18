/** What the app last put on the device. Reflects only what this app sent. */
export type OnDisplay
  = | { kind: 'company', companyId: string }
    | { kind: 'clock' }
    | { kind: 'unknown' }

/** App-wide settings, as `GET /api/settings` returns them. */
export interface AppSettings {
  onDisplay: OnDisplay
  /** Backlight level (1–100) applied whenever the display is Cleared. */
  clockBrightness: number
}
