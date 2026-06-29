import { describe, expect, it, vi } from 'vitest'
import { loadImageForPicking } from './loadImageForPicking'

/** A fetch stub that resolves to a Response carrying the given image bytes. */
function imageResponse(bytes: number[], type = 'image/png'): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { 'Content-Type': type }
  })
}

describe('loadImageForPicking', () => {
  it('returns a File built from the proxied image bytes', async () => {
    const bytes = [137, 80, 78, 71]
    const fetcher = vi.fn().mockResolvedValue(imageResponse(bytes, 'image/png'))

    const file = await loadImageForPicking('https://example.com/logo.png', fetcher)

    expect(file).toBeInstanceOf(File)
    expect(file.type).toBe('image/png')
    expect([...new Uint8Array(await file.arrayBuffer())]).toEqual(bytes)
  })

  it('requests the image-proxy route with the source URL encoded as a query param', async () => {
    const fetcher = vi.fn().mockResolvedValue(imageResponse([1]))

    await loadImageForPicking('https://example.com/path/logo.png?size=large', fetcher)

    expect(fetcher).toHaveBeenCalledWith(
      '/api/image-proxy?url=https%3A%2F%2Fexample.com%2Fpath%2Flogo.png%3Fsize%3Dlarge'
    )
  })

  it('derives the file name from the URL path, ignoring the query string', async () => {
    const fetcher = vi.fn().mockResolvedValue(imageResponse([1], 'image/png'))

    const file = await loadImageForPicking('https://cdn.example.com/assets/acme-logo.png?v=2', fetcher)

    expect(file.name).toBe('acme-logo.png')
  })

  it('falls back to a name with the content-type extension when the URL has no basename', async () => {
    const fetcher = vi.fn().mockResolvedValue(imageResponse([1], 'image/svg+xml'))

    const file = await loadImageForPicking('https://example.com/', fetcher)

    expect(file.name).toBe('logo.svg')
  })

  it('maps image/jpeg to a .jpg fallback name', async () => {
    const fetcher = vi.fn().mockResolvedValue(imageResponse([1], 'image/jpeg'))

    const file = await loadImageForPicking('https://example.com/', fetcher)

    expect(file.name).toBe('logo.jpg')
  })

  it('throws when the proxy responds with an error status', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('nope', { status: 422 }))

    await expect(loadImageForPicking('https://example.com/logo.png', fetcher)).rejects.toThrow()
  })
})
