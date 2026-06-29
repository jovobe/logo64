import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { setup, fetch } from '@nuxt/test-utils/e2e'

// A throwaway upstream origin the proxy fetches from, so the test never
// depends on the public internet. Serves a sharp-generated PNG and a
// deliberately non-image response.
let upstream: Server
let upstreamUrl: string

async function redPng(): Promise<Buffer> {
  return sharp({ create: { width: 8, height: 8, channels: 3, background: { r: 255, g: 0, b: 0 } } })
    .png()
    .toBuffer()
}

beforeAll(async () => {
  const png = await redPng()
  upstream = createServer((req, res) => {
    if (req.url === '/logo.png') {
      res.writeHead(200, { 'Content-Type': 'image/png' })
      res.end(png)
    } else if (req.url === '/not-image') {
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end('<html>not an image</html>')
    } else if (req.url === '/huge.png') {
      // 11 MB of image/png-typed bytes: over the proxy's size cap.
      res.writeHead(200, { 'Content-Type': 'image/png' })
      res.end(Buffer.alloc(11 * 1024 * 1024))
    } else {
      res.writeHead(404)
      res.end()
    }
  })
  await new Promise<void>(resolve => upstream.listen(0, resolve))
  const { port } = upstream.address() as AddressInfo
  upstreamUrl = `http://127.0.0.1:${port}`
})

afterAll(() => {
  upstream?.close()
})

describe('image-proxy API (e2e)', async () => {
  await setup({ setupTimeout: 240_000 })

  it('fetches a cross-origin image and returns its bytes with the upstream image content type', async () => {
    const res = await fetch(`/api/image-proxy?url=${encodeURIComponent(`${upstreamUrl}/logo.png`)}`)

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toMatch(/^image\/png/)
    const bytes = Buffer.from(await res.arrayBuffer())
    const meta = await sharp(bytes).metadata()
    expect(meta.format).toBe('png')
    expect(meta.width).toBe(8)
    expect(meta.height).toBe(8)
  })

  it('rejects an upstream response that is not an image', async () => {
    const res = await fetch(`/api/image-proxy?url=${encodeURIComponent(`${upstreamUrl}/not-image`)}`)

    expect(res.status).toBe(422)
  })

  it('rejects a request with no url parameter', async () => {
    const res = await fetch('/api/image-proxy')

    expect(res.status).toBe(400)
  })

  it('rejects a failed upstream response', async () => {
    const res = await fetch(`/api/image-proxy?url=${encodeURIComponent(`${upstreamUrl}/missing`)}`)

    expect(res.status).toBe(422)
  })

  it('rejects an image larger than the size cap', async () => {
    const res = await fetch(`/api/image-proxy?url=${encodeURIComponent(`${upstreamUrl}/huge.png`)}`)

    expect(res.status).toBe(413)
  })
})
