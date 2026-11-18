import { clampBrightness } from '../../app/utils/brightness'

/**
 * A Brightness as a request sent it: a number, or a numeric string from a
 * multipart field. Missing, `null` and empty mean "not provided" (`undefined`);
 * anything non-numeric is a 400. Valid values are rounded and clamped to 1–100.
 */
export function parseBrightnessInput(raw: unknown, field = 'brightness'): number | undefined {
  if (raw === undefined || raw === null) return undefined
  if (typeof raw === 'string' && raw.trim() === '') return undefined
  const value = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : Number.NaN
  if (!Number.isFinite(value)) {
    throw createError({ statusCode: 400, message: `${field} must be a number` })
  }
  return clampBrightness(value)
}
