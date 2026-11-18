import { mkdtempSync, rmSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { setup, $fetch, fetch } from '@nuxt/test-utils/e2e'

// Isolate the server's data dir so the e2e run never touches real ./data.
// Set before setup() so the spawned server process inherits it.
const dataDir = mkdtempSync(join(tmpdir(), 'pixoo-e2e-'))
process.env.PIXOO_DATA_DIR = dataDir

// Serves a logo for JSON (`logoUrl`) creates, so they don't depend on the internet.
const logoServer = createServer(async (_req, res) => {
  res.writeHead(200, { 'Content-Type': 'image/png' })
  res.end(await squareRedPng())
})
await new Promise<void>(resolve => logoServer.listen(0, '127.0.0.1', resolve))
const logoUrl = `http://127.0.0.1:${(logoServer.address() as AddressInfo).port}/logo.png`

afterAll(async () => {
  await new Promise(resolve => logoServer.close(resolve))
  rmSync(dataDir, { recursive: true, force: true })
})

interface Company {
  id: string
  bgColor: string
  border: number
  brightness: number
  pixooHex: string
}

async function widePng(): Promise<Buffer> {
  // 64x16 solid red: when contained on a 64x64 panel it is letterboxed,
  // so the corners are background color, not part of the logo.
  return sharp({ create: { width: 64, height: 16, channels: 3, background: { r: 255, g: 0, b: 0 } } })
    .png()
    .toBuffer()
}

async function squareRedPng(): Promise<Buffer> {
  // 64x64 solid red: fills the whole panel when there is no border.
  return sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 255, g: 0, b: 0 } } })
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
      body: { bgColor: '#00ff00' }
    })

    // If reprocessing read the original (transparent letterbox), the corner is now green.
    // If it read the baked thumbnail, the corner would stay black.
    expect(updated.bgColor).toBe('#00ff00')
    expect(updated.pixooHex.slice(0, 6)).toBe('00ff00')
  })

  it('bakes a multipart border into the device output and persists it', async () => {
    const form = new FormData()
    form.append('name', 'Bordered')
    form.append('bgColor', '#000000')
    form.append('border', '8')
    form.append('logo', new Blob([await squareRedPng()], { type: 'image/png' }), 'logo.png')

    const created = await $fetch<Company>('/api/companies', { method: 'POST', body: form })

    expect(created.border).toBe(8)
    // 8px black border around a shrunk red square: corner is bg, centre is red.
    expect(created.pixooHex.slice(0, 6)).toBe('000000')
    const centre = (32 * 64 + 32) * 6
    expect(created.pixooHex.slice(centre, centre + 6)).toBe('ff0000')
  })

  it('reprocesses and persists when only the border changes (JSON body)', async () => {
    const form = new FormData()
    form.append('name', 'Edit Border Co')
    form.append('bgColor', '#000000')
    form.append('logo', new Blob([await squareRedPng()], { type: 'image/png' }), 'logo.png')

    const created = await $fetch<Company>('/api/companies', { method: 'POST', body: form })

    // Border 0: the red square fills the panel, so the corner is red.
    expect(created.border).toBe(0)
    expect(created.pixooHex.slice(0, 6)).toBe('ff0000')

    const updated = await $fetch<Company>(`/api/companies/${created.id}`, {
      method: 'PUT',
      body: { border: 8 }
    })

    // Reprocessed from the original: an 8px black border now rings a shrunk red
    // square — corner is bg, centre is red — and the new border is persisted.
    expect(updated.border).toBe(8)
    expect(updated.pixooHex.slice(0, 6)).toBe('000000')
    const centre = (32 * 64 + 32) * 6
    expect(updated.pixooHex.slice(centre, centre + 6)).toBe('ff0000')
  })

  it('clamps an out-of-range border on update (JSON body)', async () => {
    const form = new FormData()
    form.append('name', 'Clamp Edit Co')
    form.append('bgColor', '#000000')
    form.append('logo', new Blob([await squareRedPng()], { type: 'image/png' }), 'logo.png')
    const created = await $fetch<Company>('/api/companies', { method: 'POST', body: form })

    const updated = await $fetch<Company>(`/api/companies/${created.id}`, {
      method: 'PUT',
      body: { border: 999 }
    })

    expect(updated.border).toBe(24)
  })

  it('accepts and bakes a border from a multipart update', async () => {
    const form = new FormData()
    form.append('name', 'Multipart Edit Co')
    form.append('bgColor', '#000000')
    form.append('logo', new Blob([await squareRedPng()], { type: 'image/png' }), 'logo.png')
    const created = await $fetch<Company>('/api/companies', { method: 'POST', body: form })

    const editForm = new FormData()
    editForm.append('border', '8')
    const updated = await $fetch<Company>(`/api/companies/${created.id}`, { method: 'PUT', body: editForm })

    expect(updated.border).toBe(8)
    expect(updated.pixooHex.slice(0, 6)).toBe('000000')
    const centre = (32 * 64 + 32) * 6
    expect(updated.pixooHex.slice(centre, centre + 6)).toBe('ff0000')
  })

  it('restores full size when reverting a border on a legacy record with no stored original', async () => {
    // Create normally, then mutate the store to look like a pre-"persist
    // original" record: no originalPath, no .orig file. Reprocessing must not
    // compound on the baked thumbnail; reverting the border has to come back to
    // full size, and the original should be backfilled from the thumbnail.
    const form = new FormData()
    form.append('name', 'Legacy Co')
    form.append('bgColor', '#000000')
    form.append('logo', new Blob([await squareRedPng()], { type: 'image/png' }), 'logo.png')
    const created = await $fetch<Company>('/api/companies', { method: 'POST', body: form })
    expect(created.pixooHex.slice(0, 6)).toBe('ff0000') // full red

    const companiesFile = join(dataDir, 'companies.json')
    const records = JSON.parse(readFileSync(companiesFile, 'utf-8')) as Array<Record<string, unknown>>
    const record = records.find(r => r.id === created.id)!
    unlinkSync(record.originalPath as string)
    delete record.originalPath
    writeFileSync(companiesFile, JSON.stringify(records, null, 2))

    // Add a border: reprocessed from the adopted thumbnail, corner is now bg.
    const bordered = await $fetch<Company>(`/api/companies/${created.id}`, { method: 'PUT', body: { border: 12 } })
    expect(bordered.border).toBe(12)
    expect(bordered.pixooHex.slice(0, 6)).toBe('000000')

    // Revert: must reprocess from the backfilled original, restoring full red.
    const reverted = await $fetch<Company>(`/api/companies/${created.id}`, { method: 'PUT', body: { border: 0 } })
    expect(reverted.border).toBe(0)
    expect(reverted.pixooHex.slice(0, 6)).toBe('ff0000')

    // The original was backfilled, so it persists for future edits.
    const after = JSON.parse(readFileSync(companiesFile, 'utf-8')) as Array<Record<string, unknown>>
    expect(after.find(r => r.id === created.id)!.originalPath).toBeTruthy()
  })

  it('serves the pristine original for the preview, unaffected by a baked border', async () => {
    // A 64x16 logo: the thumbnail is letterboxed to 64x64, but the original
    // keeps its own dimensions. The edit preview renders this so it can apply
    // the live border instead of re-bordering the baked thumbnail.
    const form = new FormData()
    form.append('name', 'Preview Co')
    form.append('bgColor', '#000000')
    form.append('logo', new Blob([await widePng()], { type: 'image/png' }), 'logo.png')
    const created = await $fetch<Company>('/api/companies', { method: 'POST', body: form })

    await $fetch(`/api/companies/${created.id}`, { method: 'PUT', body: { border: 16 } })

    const original = await $fetch<Blob>(`/api/companies/${created.id}/original`)
    const meta = await sharp(Buffer.from(await original.arrayBuffer())).metadata()
    expect(meta.width).toBe(64)
    expect(meta.height).toBe(16)
  })

  it('clamps an out-of-range border on create (JSON body)', async () => {
    const created = await $fetch<Company>('/api/companies', {
      method: 'POST',
      body: { name: 'Clamped', bgColor: '#000000', border: 999, logoUrl: 'https://placehold.co/64x64/00ff00/00ff00.png' }
    })

    expect(created.border).toBe(24)
  })

  describe('Brightness', () => {
    async function createMultipart(name: string, brightness?: string): Promise<Company> {
      const form = new FormData()
      form.append('name', name)
      form.append('bgColor', '#000000')
      if (brightness !== undefined) form.append('brightness', brightness)
      form.append('logo', new Blob([await squareRedPng()], { type: 'image/png' }), 'logo.png')
      return $fetch<Company>('/api/companies', { method: 'POST', body: form })
    }

    it('defaults a new Company to 100', async () => {
      const created = await createMultipart('Default Brightness Co')

      expect(created.brightness).toBe(100)
    })

    it('accepts a multipart Brightness on create, rounded', async () => {
      const created = await createMultipart('Dim Co', '39.6')

      expect(created.brightness).toBe(40)
      const all = await $fetch<Company[]>('/api/companies')
      expect(all.find(c => c.id === created.id)!.brightness).toBe(40)
    })

    it('clamps an out-of-range Brightness on create (JSON body)', async () => {
      const tooLow = await $fetch<Company>('/api/companies', {
        method: 'POST',
        body: { name: 'Too Low', bgColor: '#000000', brightness: 0, logoUrl }
      })
      const tooHigh = await $fetch<Company>('/api/companies', {
        method: 'POST',
        body: { name: 'Too High', bgColor: '#000000', brightness: 250, logoUrl }
      })

      expect(tooLow.brightness).toBe(1)
      expect(tooHigh.brightness).toBe(100)
    })

    it('updates Brightness from a JSON body without rerunning the Logo pipeline', async () => {
      const created = await createMultipart('Edit Brightness Co')

      const updated = await $fetch<Company>(`/api/companies/${created.id}`, {
        method: 'PUT',
        body: { brightness: -5 }
      })

      expect(updated.brightness).toBe(1)
      expect(updated.pixooHex).toBe(created.pixooHex)
    })

    it('updates Brightness from a multipart body, rounded and clamped', async () => {
      const created = await createMultipart('Multipart Brightness Co', '50')

      const form = new FormData()
      form.append('brightness', '100.4')
      const updated = await $fetch<Company>(`/api/companies/${created.id}`, { method: 'PUT', body: form })

      expect(updated.brightness).toBe(100)
      expect(updated.pixooHex).toBe(created.pixooHex)
    })

    it('leaves Brightness unchanged when an update does not mention it', async () => {
      const created = await createMultipart('Keep Brightness Co', '30')

      const updated = await $fetch<Company>(`/api/companies/${created.id}`, {
        method: 'PUT',
        body: { name: 'Renamed' }
      })

      expect(updated.brightness).toBe(30)
    })

    it('treats an empty multipart field as not provided: 100 on create, unchanged on update', async () => {
      const created = await createMultipart('Empty Field Co', '')
      expect(created.brightness).toBe(100)

      await $fetch(`/api/companies/${created.id}`, { method: 'PUT', body: { brightness: 35 } })
      const form = new FormData()
      form.append('brightness', '')
      const updated = await $fetch<Company>(`/api/companies/${created.id}`, { method: 'PUT', body: form })

      expect(updated.brightness).toBe(35)
    })

    it('treats a JSON null as not provided: 100 on create, unchanged on update', async () => {
      const created = await $fetch<Company>('/api/companies', {
        method: 'POST',
        body: { name: 'Null Co', bgColor: '#000000', brightness: null, logoUrl }
      })
      expect(created.brightness).toBe(100)

      await $fetch(`/api/companies/${created.id}`, { method: 'PUT', body: { brightness: 45 } })
      const updated = await $fetch<Company>(`/api/companies/${created.id}`, {
        method: 'PUT',
        body: { brightness: null }
      })

      expect(updated.brightness).toBe(45)
    })

    it('rejects a non-numeric Brightness on create and update with 400, changing nothing', async () => {
      const before = await $fetch<Company[]>('/api/companies')
      const form = new FormData()
      form.append('name', 'Bad Brightness Co')
      form.append('brightness', 'bright')
      form.append('logo', new Blob([await squareRedPng()], { type: 'image/png' }), 'logo.png')
      const badCreate = await fetch('/api/companies', { method: 'POST', body: form })
      expect(badCreate.status).toBe(400)
      expect(await $fetch<Company[]>('/api/companies')).toEqual(before)

      const created = await createMultipart('Kept Brightness Co', '55')
      const badJson = await fetch(`/api/companies/${created.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brightness: 'very' })
      })
      const badMultipartForm = new FormData()
      badMultipartForm.append('brightness', 'abc')
      const badMultipart = await fetch(`/api/companies/${created.id}`, { method: 'PUT', body: badMultipartForm })

      expect(badJson.status).toBe(400)
      expect(badMultipart.status).toBe(400)
      const all = await $fetch<Company[]>('/api/companies')
      expect(all.find(c => c.id === created.id)!.brightness).toBe(55)
    })
  })
})
