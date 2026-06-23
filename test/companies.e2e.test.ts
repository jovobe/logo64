import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { setup, $fetch } from '@nuxt/test-utils/e2e'

// Isolate the server's data dir so the e2e run never touches real ./data.
// Set before setup() so the spawned server process inherits it.
const dataDir = mkdtempSync(join(tmpdir(), 'pixoo-e2e-'))
process.env.PIXOO_DATA_DIR = dataDir

afterAll(() => {
  rmSync(dataDir, { recursive: true, force: true })
})

interface Company {
  id: string
  bgColor: string
  pixooHex: string
}

async function widePng(): Promise<Buffer> {
  // 64x16 solid red: when contained on a 64x64 panel it is letterboxed,
  // so the corners are background color, not part of the logo.
  return sharp({ create: { width: 64, height: 16, channels: 3, background: { r: 255, g: 0, b: 0 } } })
    .png()
    .toBuffer()
}

describe('companies API (e2e)', async () => {
  await setup({ setupTimeout: 240_000 })

  it('reprocesses a background-color change from the original upload, not the baked thumbnail', async () => {
    const form = new FormData()
    form.append('name', 'Wide Co')
    form.append('bgColor', '#000000')
    form.append('logo', new Blob([await widePng()], { type: 'image/png' }), 'logo.png')

    const created = await $fetch<Company>('/api/companies', { method: 'POST', body: form })

    // Corner pixel reflects the black background the logo was letterboxed onto.
    expect(created.pixooHex.slice(0, 6)).toBe('000000')

    const updated = await $fetch<Company>(`/api/companies/${created.id}`, {
      method: 'PUT',
      body: { bgColor: '#00ff00' },
    })

    // If reprocessing read the original (transparent letterbox), the corner is now green.
    // If it read the baked thumbnail, the corner would stay black.
    expect(updated.bgColor).toBe('#00ff00')
    expect(updated.pixooHex.slice(0, 6)).toBe('00ff00')
  })
})
