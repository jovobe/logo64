import { describe, expect, it } from 'vitest'
import { clampBorder, computeLetterboxRect, computeLogoRect, MAX_BORDER } from './letterboxRect'

describe('clampBorder', () => {
  it('passes through an in-range integer', () => {
    expect(clampBorder(8)).toBe(8)
  })

  it('rounds a non-integer to the nearest integer', () => {
    expect(clampBorder(3.7)).toBe(4)
  })

  it('clamps below 0 up to 0', () => {
    expect(clampBorder(-5)).toBe(0)
  })

  it('clamps above the max down to the max', () => {
    expect(clampBorder(999)).toBe(MAX_BORDER)
  })

  it('treats non-finite input as 0', () => {
    expect(clampBorder(Number.NaN)).toBe(0)
  })
})

describe('computeLetterboxRect', () => {
  it('square image — fills the entire canvas', () => {
    expect(computeLetterboxRect(64, 64, 64)).toEqual({ x: 0, y: 0, width: 64, height: 64 })
  })

  it('small square — upscaled to fill the entire canvas', () => {
    expect(computeLetterboxRect(32, 32, 64)).toEqual({ x: 0, y: 0, width: 64, height: 64 })
  })

  it('wide image — letterboxed with padding above and below', () => {
    // 64×16 in 64×64: scale=1, drawn at y=24
    expect(computeLetterboxRect(64, 16, 64)).toEqual({ x: 0, y: 24, width: 64, height: 16 })
  })

  it('tall image — letterboxed with padding left and right', () => {
    // 16×64 in 64×64: scale=1, drawn at x=24
    expect(computeLetterboxRect(16, 64, 64)).toEqual({ x: 24, y: 0, width: 16, height: 64 })
  })

  it('border 0 is identical to no border', () => {
    expect(computeLetterboxRect(64, 16, 64, 0)).toEqual(computeLetterboxRect(64, 16, 64))
  })

  it('square image with a border — shrinks into the inner box and offsets by the border', () => {
    // border 8: inner box 48×48, square fills it, offset by 8 on all sides
    expect(computeLetterboxRect(64, 64, 64, 8)).toEqual({ x: 8, y: 8, width: 48, height: 48 })
  })

  it('wide image with a border — letterboxed within the inner box, then offset', () => {
    // border 8: inner 48; scale=0.75 -> 48×12; centered in inner (y+=18), all +8
    expect(computeLetterboxRect(64, 16, 64, 8)).toEqual({ x: 8, y: 26, width: 48, height: 12 })
  })
})

describe('computeLogoRect', () => {
  it('positions a square logo on the 64-pixel panel with the given border', () => {
    // The single seam shared by the canvas preview and the server pipeline:
    // it fixes the panel at 64×64 so both sides position the logo identically.
    expect(computeLogoRect(64, 64, 8)).toEqual({ x: 8, y: 8, width: 48, height: 48 })
  })

  it('normalizes the border so the preview and the device agree on out-of-range input', () => {
    // The UI's number input can emit non-integer or out-of-range values; the
    // seam clamps them so the client preview matches the clamped server output.
    expect(computeLogoRect(64, 64, 99)).toEqual(computeLogoRect(64, 64, MAX_BORDER))
    expect(computeLogoRect(64, 64, 3.7)).toEqual(computeLogoRect(64, 64, 4))
    expect(computeLogoRect(64, 64, -5)).toEqual(computeLogoRect(64, 64, 0))
  })
})
