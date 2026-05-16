import { describe, expect, it } from 'vitest'
import { computeLetterboxRect } from './letterboxRect'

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
})
