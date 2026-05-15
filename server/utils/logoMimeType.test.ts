import { describe, expect, it } from 'vitest'
import { assertLogoMimeType } from './logoMimeType'

describe('assertLogoMimeType', () => {
  it('accepts image/png without throwing', () => {
    expect(() => assertLogoMimeType('image/png')).not.toThrow()
  })

  it('accepts image/jpeg without throwing', () => {
    expect(() => assertLogoMimeType('image/jpeg')).not.toThrow()
  })

  it('accepts image/webp without throwing', () => {
    expect(() => assertLogoMimeType('image/webp')).not.toThrow()
  })

  it('accepts image/svg+xml without throwing', () => {
    expect(() => assertLogoMimeType('image/svg+xml')).not.toThrow()
  })

  it('rejects image/gif with a message listing accepted types', () => {
    expect(() => assertLogoMimeType('image/gif')).toThrowError(/PNG|JPG|WebP|SVG/i)
  })

  it('rejects application/pdf with a message listing accepted types', () => {
    expect(() => assertLogoMimeType('application/pdf')).toThrowError(/PNG|JPG|WebP|SVG/i)
  })

  it('rejects empty string with a message listing accepted types', () => {
    expect(() => assertLogoMimeType('')).toThrowError(/PNG|JPG|WebP|SVG/i)
  })
})
