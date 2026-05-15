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
