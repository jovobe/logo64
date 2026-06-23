import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { logoPipeline } from './logoPipeline'

async function makePng(width: number, height: number, r: number, g: number, b: number): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r, g, b } } }).png().toBuffer()
}

async function makeTransparentPng(width: number, height: number): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0 } } }).png().toBuffer()
}

describe('LogoPipeline', () => {
  it('square image — thumbnail is 64×64 PNG', async () => {
    const input = await makePng(32, 32, 255, 0, 0)
    const { thumbnail } = await logoPipeline(input, '#000000')
    const meta = await sharp(thumbnail).metadata()
    expect(meta.width).toBe(64)
    expect(meta.height).toBe(64)
    expect(meta.format).toBe('png')
  })

  it('wide image — letterboxed: padding pixels match bgColor', async () => {
    const input = await makePng(64, 8, 255, 255, 255)
    const { thumbnail } = await logoPipeline(input, '#ff0000')
    const raw = await sharp(thumbnail).raw().toBuffer()
    const topLeftR = raw[0]
    const topLeftG = raw[1]
    const topLeftB = raw[2]
    expect(topLeftR).toBe(0xff)
    expect(topLeftG).toBe(0x00)
    expect(topLeftB).toBe(0x00)
  })

  it('tall image — letterboxed: padding pixels match bgColor', async () => {
    const input = await makePng(8, 64, 255, 255, 255)
    const { thumbnail } = await logoPipeline(input, '#0000ff')
    const raw = await sharp(thumbnail).raw().toBuffer()
    const topLeftR = raw[0]
    const topLeftG = raw[1]
    const topLeftB = raw[2]
    expect(topLeftR).toBe(0x00)
    expect(topLeftG).toBe(0x00)
    expect(topLeftB).toBe(0xff)
  })

  it('transparent PNG — pixels are flattened against bgColor', async () => {
    const input = await makeTransparentPng(32, 32)
    const { thumbnail } = await logoPipeline(input, '#00ff00')
    const raw = await sharp(thumbnail).raw().toBuffer()
    const centerOffset = (32 * 64 + 32) * 3
    const r = raw[centerOffset]
    const g = raw[centerOffset + 1]
    const b = raw[centerOffset + 2]
    expect(r).toBe(0x00)
    expect(g).toBe(0xff)
    expect(b).toBe(0x00)
  })

  it('border fills the outer ring with the background color and keeps the logo centered', async () => {
    const input = await makePng(64, 64, 255, 0, 0) // solid red, fills the panel without a border
    const { thumbnail, pixooHex } = await logoPipeline(input, '#0000ff', 8)
    const raw = await sharp(thumbnail).raw().toBuffer()

    const pixel = (row: number, col: number) => [raw[(row * 64 + col) * 3], raw[(row * 64 + col) * 3 + 1], raw[(row * 64 + col) * 3 + 2]]

    // outermost ring and anywhere inside the 8px border is background blue
    expect(pixel(0, 0)).toEqual([0x00, 0x00, 0xff])
    expect(pixel(4, 4)).toEqual([0x00, 0x00, 0xff])
    // the centre still shows the (shrunk) red logo
    expect(pixel(32, 32)).toEqual([0xff, 0x00, 0x00])

    expect(pixooHex).toHaveLength(24576)
  })

  it('border composes with letterboxing for a wide logo', async () => {
    const input = await makePng(64, 16, 255, 0, 0) // wide red
    const { thumbnail } = await logoPipeline(input, '#0000ff', 8)
    const raw = await sharp(thumbnail).raw().toBuffer()
    const pixel = (row: number, col: number) => [raw[(row * 64 + col) * 3], raw[(row * 64 + col) * 3 + 1], raw[(row * 64 + col) * 3 + 2]]

    // rect for (64x16, border 8) is { x:8, y:26, w:48, h:12 }: red band rows 26..37, cols 8..55
    expect(pixel(0, 0)).toEqual([0x00, 0x00, 0xff]) // corner = bg
    expect(pixel(20, 30)).toEqual([0x00, 0x00, 0xff]) // above the band (letterbox) = bg
    expect(pixel(32, 2)).toEqual([0x00, 0x00, 0xff]) // left border = bg
    expect(pixel(32, 32)).toEqual([0xff, 0x00, 0x00]) // inside the band = red
  })

  it('pixooHex is exactly 24576 characters', async () => {
    const input = await makePng(32, 32, 128, 128, 128)
    const { pixooHex } = await logoPipeline(input, '#000000')
    expect(pixooHex).toHaveLength(24576)
  })

  it('pixooHex is valid RRGGBB hex encoding', async () => {
    const input = await makePng(64, 64, 255, 128, 0)
    const { pixooHex } = await logoPipeline(input, '#000000')
    expect(pixooHex).toMatch(/^[0-9a-f]{24576}$/)
    expect(pixooHex.slice(0, 6)).toBe('ff8000')
  })
})
