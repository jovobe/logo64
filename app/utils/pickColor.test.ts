import { describe, expect, it } from 'vitest'
import { hexAtCoordinate, pointerToCanvasCoord } from './pickColor'

/** Build an ImageData-like object from a flat RGBA pixel grid. */
function makeImageData(width: number, height: number, pixels: number[]): ImageData {
  return { width, height, data: new Uint8ClampedArray(pixels), colorSpace: 'srgb' } as ImageData
}

describe('hexAtCoordinate', () => {
  it('returns the lowercase hex of a solid-color pixel', () => {
    // 1×1 opaque red
    const img = makeImageData(1, 1, [255, 0, 0, 255])
    expect(hexAtCoordinate(img, 0, 0)).toBe('#ff0000')
  })

  it('reads the pixel at the given coordinate, not its neighbors', () => {
    // 2×2 black grid with one green pixel at (1, 0)
    const img = makeImageData(2, 2, [
      0, 0, 0, 255, /* (1,0) */ 0, 128, 0, 255,
      0, 0, 0, 255, /* */ 0, 0, 0, 255
    ])
    expect(hexAtCoordinate(img, 1, 0)).toBe('#008000')
    expect(hexAtCoordinate(img, 0, 0)).toBe('#000000')
  })

  it('returns null for a (near-)transparent pixel, like extractBgColor skips them', () => {
    expect(hexAtCoordinate(makeImageData(1, 1, [255, 0, 0, 0]), 0, 0)).toBeNull()
    expect(hexAtCoordinate(makeImageData(1, 1, [255, 0, 0, 49]), 0, 0)).toBeNull()
    // alpha at/above the threshold is treated as a real, pickable pixel
    expect(hexAtCoordinate(makeImageData(1, 1, [255, 0, 0, 50]), 0, 0)).toBe('#ff0000')
  })
})

describe('pointerToCanvasCoord', () => {
  // The preview canvas is intrinsically 64×64 but displayed at 176×176 (size-44).
  const display = { rectWidth: 176, rectHeight: 176 }

  it('maps the top-left of the display to grid cell (0, 0)', () => {
    expect(pointerToCanvasCoord({ offsetX: 0, offsetY: 0, ...display })).toEqual({ x: 0, y: 0 })
  })

  it('maps the center of the display to the center grid cell', () => {
    expect(pointerToCanvasCoord({ offsetX: 88, offsetY: 88, ...display })).toEqual({ x: 32, y: 32 })
  })

  it('maps a point just inside the far edge to the last grid cell', () => {
    expect(pointerToCanvasCoord({ offsetX: 175, offsetY: 175, ...display })).toEqual({ x: 63, y: 63 })
  })

  it('floors within a cell so any point inside it maps to the same cell', () => {
    // cell 0 spans [0, 2.75) display px; both ends land in cell 0
    expect(pointerToCanvasCoord({ offsetX: 0.1, offsetY: 2.7, ...display })).toEqual({ x: 0, y: 0 })
    // 2.75 display px is the start of cell 1
    expect(pointerToCanvasCoord({ offsetX: 2.75, offsetY: 2.75, ...display })).toEqual({ x: 1, y: 1 })
  })

  it('clamps offsets at or beyond the edges into the grid', () => {
    expect(pointerToCanvasCoord({ offsetX: 176, offsetY: 200, ...display })).toEqual({ x: 63, y: 63 })
    expect(pointerToCanvasCoord({ offsetX: -10, offsetY: -1, ...display })).toEqual({ x: 0, y: 0 })
  })

  it('treats non-finite offsets as the origin', () => {
    expect(pointerToCanvasCoord({ offsetX: Number.NaN, offsetY: Number.NaN, ...display })).toEqual({ x: 0, y: 0 })
  })
})
