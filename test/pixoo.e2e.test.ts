import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { setup, $fetch, fetch } from '@nuxt/test-utils/e2e'
import { startFakePixoo } from './support/fakePixoo'

// Isolated data dir and a fake device, both set before setup() so the spawned
// server process inherits them.
const dataDir = mkdtempSync(join(tmpdir(), 'pixoo-e2e-'))
process.env.PIXOO_DATA_DIR = dataDir
const pixoo = await startFakePixoo()
process.env.PIXOO_IP = pixoo.address

afterAll(async () => {
  await pixoo.close()
  rmSync(dataDir, { recursive: true, force: true })
})

interface Company {
  id: string
  pixooHex: string
}

async function createCompany(name: string, brightness?: number): Promise<Company> {
  const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 255, g: 0, b: 0 } } })
    .png()
    .toBuffer()
  const form = new FormData()
  form.append('name', name)
  form.append('bgColor', '#000000')
  if (brightness !== undefined) form.append('brightness', String(brightness))
  form.append('logo', new Blob([png], { type: 'image/png' }), 'logo.png')
  return $fetch<Company>('/api/companies', { method: 'POST', body: form })
}

describe('device actions (e2e, fake Pixoo)', async () => {
  await setup({ setupTimeout: 240_000 })

  beforeEach(() => pixoo.reset())

  it('Show applies the Company\'s Brightness, resets the GIF id, then sends its Logo', async () => {
    const company = await createCompany('Show Co', 35)

    await $fetch('/api/pixoo/show', { method: 'POST', body: { companyId: company.id } })

    expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness', 'Draw/ResetHttpGifId', 'Draw/SendHttpGif'])
    expect(pixoo.commands[0]).toEqual({ Command: 'Channel/SetBrightness', Brightness: 35 })
    expect(pixoo.commands[2]).toMatchObject({
      PicWidth: 64,
      PicData: Buffer.from(company.pixooHex, 'hex').toString('base64')
    })
  })

  it('Clear applies the default Clock Brightness, then switches the device to the clock channel', async () => {
    await $fetch('/api/pixoo/clear', { method: 'POST' })

    expect(pixoo.commands).toEqual([
      { Command: 'Channel/SetBrightness', Brightness: 100 },
      { Command: 'Channel/SetIndex', SelectIndex: 0 }
    ])
  })

  it('Show reports a device error and stops when a command fails', async () => {
    const company = await createCompany('Failing Co')
    pixoo.failOn('Draw/ResetHttpGifId', { message: 'Display busy' })

    const response = await fetch('/api/pixoo/show', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId: company.id })
    })

    expect(response.status).toBe(502)
    expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness', 'Draw/ResetHttpGifId'])
  })

  it('Show sends nothing further when setting the Brightness fails', async () => {
    const company = await createCompany('Dark Co')
    pixoo.failOn('Channel/SetBrightness', { message: 'Brightness rejected' })

    const response = await fetch('/api/pixoo/show', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId: company.id })
    })

    expect(response.status).toBe(502)
    expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness'])
  })
})
