import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { setup, $fetch } from '@nuxt/test-utils/e2e'
import { startFakePixoo } from './support/fakePixoo'

// Isolated data dir and a fake device, both set before setup() so the spawned
// server process inherits them.
const dataDir = mkdtempSync(join(tmpdir(), 'pixoo-e2e-reshow-'))
process.env.PIXOO_DATA_DIR = dataDir
const pixoo = await startFakePixoo()
process.env.PIXOO_IP = pixoo.address

afterAll(async () => {
  await pixoo.close()
  rmSync(dataDir, { recursive: true, force: true })
})

interface Company {
  id: string
  bgColor: string
  border: number
  brightness: number
  pixooHex: string
}

async function createCompany(name: string): Promise<Company> {
  const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 0, g: 255, b: 0 } } })
    .png()
    .toBuffer()
  const form = new FormData()
  form.append('name', name)
  form.append('bgColor', '#000000')
  form.append('logo', new Blob([png], { type: 'image/png' }), 'logo.png')
  return $fetch<Company>('/api/companies', { method: 'POST', body: form })
}

async function onDisplay(): Promise<unknown> {
  const settings = await $fetch<{ onDisplay: unknown }>('/api/settings')
  return settings.onDisplay
}

const show = (companyId: string) => $fetch('/api/pixoo/show', { method: 'POST', body: { companyId } })
const update = (id: string, body: Record<string, unknown>) =>
  $fetch<Company & { deviceError?: string }>(`/api/companies/${id}`, { method: 'PUT', body })

describe('re-Show on save (e2e, fake Pixoo)', async () => {
  await setup({ setupTimeout: 240_000 })

  beforeEach(() => pixoo.reset())

  it('updating the On Display Company sends the full Show sequence with the saved values', async () => {
    const company = await createCompany('On Display Co')
    await show(company.id)
    pixoo.reset()

    const updated = await update(company.id, { brightness: 40, bgColor: '#ffffff', border: 4 })

    expect(updated.deviceError).toBeUndefined()
    expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness', 'Draw/ResetHttpGifId', 'Draw/SendHttpGif'])
    expect(pixoo.commands[0]).toEqual({ Command: 'Channel/SetBrightness', Brightness: 40 })
    expect(updated.pixooHex).not.toBe(company.pixooHex)
    expect(pixoo.commands[2]).toMatchObject({
      PicData: Buffer.from(updated.pixooHex, 'hex').toString('base64')
    })
  })

  it('updating a Company that is not On Display sends no device commands', async () => {
    const shown = await createCompany('Shown Co')
    const other = await createCompany('Other Co')
    await show(shown.id)
    pixoo.reset()

    const updated = await update(other.id, { brightness: 20, bgColor: '#ffffff' })

    expect(updated.brightness).toBe(20)
    expect(updated.deviceError).toBeUndefined()
    expect(pixoo.commands).toEqual([])
  })

  it('a failing re-Show still persists the update, sets On Display to unknown and reports deviceError', async () => {
    const company = await createCompany('Flaky Device Co')
    await show(company.id)
    pixoo.reset()
    pixoo.failOn('Draw/SendHttpGif', { message: 'Display busy' })

    const updated = await update(company.id, { name: 'Renamed Co', brightness: 60 })

    expect(updated.deviceError).toContain('Display busy')
    expect(updated).toMatchObject({ name: 'Renamed Co', brightness: 60 })
    const companies = await $fetch<Array<{ id: string, name: string, brightness: number }>>('/api/companies')
    expect(companies.find(c => c.id === company.id)).toMatchObject({ name: 'Renamed Co', brightness: 60 })
    expect(await onDisplay()).toEqual({ kind: 'unknown' })
  })
})
