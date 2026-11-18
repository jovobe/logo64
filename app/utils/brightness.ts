export const MIN_BRIGHTNESS = 1
export const MAX_BRIGHTNESS = 100
export const DEFAULT_BRIGHTNESS = 100

/** Round to a whole percent and clamp to 1–100; anything non-numeric falls back to the default. */
export function clampBrightness(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BRIGHTNESS
  return Math.min(MAX_BRIGHTNESS, Math.max(MIN_BRIGHTNESS, Math.round(value)))
}
