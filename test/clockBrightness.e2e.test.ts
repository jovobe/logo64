import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { setup, $fetch, fetch } from '@nuxt/test-utils/e2e'
import sharp from 'sharp'
import { startFakePixoo } from './support/fakePixoo'

// Isolated data dir and a fake device, both set before setup() so the spawned
// server process inherits them.
const dataDir = mkdtempSync(join(tmpdir(), 'pixoo-e2e-clockbrightness-'))
process.env.PIXOO_DATA_DIR = dataDir
const pixoo = await startFakePixoo()
process.env.PIXOO_IP = pixoo.address

afterAll(async () => {
  await pixoo.close()
  rmSync(dataDir, { recursive: true, force: true })
})

interface Settings {
  clockBrightness: number
  onDisplay: { kind: string }
}

const settings = () => $fetch<Settings>('/api/settings')
const putSettings = (body: Record<string, unknown>) =>
  $fetch<Settings & { deviceError?: string }>('/api/settings', { method: 'PUT', body })

async function createCompany(name: string): Promise<{ id: string }> {
  const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 0, g: 0, b: 255 } } })
    .png()
    .toBuffer()
  const form = new FormData()
  form.append('name', name)
  form.append('bgColor', '#000000')
  form.append('logo', new Blob([png], { type: 'image/png' }), 'logo.png')
  return $fetch<{ id: string }>('/api/companies', { method: 'POST', body: form })
}

describe('Clock Brightness (e2e, fake Pixoo)', async () => {
  await setup({ setupTimeout: 240_000 })

  beforeEach(() => pixoo.reset())

  it('defaults to 100', async () => {
    expect((await settings()).clockBrightness).toBe(100)
  })

  it('is saved by PUT, rounded and clamped to 1–100', async () => {
    expect((await putSettings({ clockBrightness: 42.6 })).clockBrightness).toBe(43)
    expect((await settings()).clockBrightness).toBe(43)

    expect((await putSettings({ clockBrightness: 500 })).clockBrightness).toBe(100)
    expect((await putSettings({ clockBrightness: -3 })).clockBrightness).toBe(1)
    expect((await settings()).clockBrightness).toBe(1)
  })

  it('is left unchanged by a null clockBrightness', async () => {
    await putSettings({ clockBrightness: 70 })

    expect((await putSettings({ clockBrightness: null })).clockBrightness).toBe(70)
    expect((await settings()).clockBrightness).toBe(70)
  })

  it('rejects a non-numeric clockBrightness with 400, keeping the saved value', async () => {
    await putSettings({ clockBrightness: 72 })

    const response = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clockBrightness: 'max' })
    })

    expect(response.status).toBe(400)
    expect((await settings()).clockBrightness).toBe(72)
  })

  it('is applied on Clear, before switching to the clock', async () => {
    await putSettings({ clockBrightness: 30 })
    pixoo.reset()

    await $fetch('/api/pixoo/clear', { method: 'POST' })

    expect(pixoo.commands).toEqual([
      { Command: 'Channel/SetBrightness', Brightness: 30 },
      { Command: 'Channel/SetIndex', SelectIndex: 0 }
    ])
  })

  it('is sent to the device right away when saved while the clock is On Display', async () => {
    await $fetch('/api/pixoo/clear', { method: 'POST' })
    pixoo.reset()

    await putSettings({ clockBrightness: 55 })

    expect(pixoo.commands).toEqual([{ Command: 'Channel/SetBrightness', Brightness: 55 }])
  })

  it('is only saved, without touching the device, while a Company is On Display', async () => {
    const company = await createCompany('Shown Co')
    await $fetch('/api/pixoo/show', { method: 'POST', body: { companyId: company.id } })
    pixoo.reset()

    await putSettings({ clockBrightness: 20 })

    expect(pixoo.commands).toEqual([])
    expect((await settings()).clockBrightness).toBe(20)
  })

  it('stays saved when the device rejects it, with On Display unknown and the device error reported', async () => {
    await $fetch('/api/pixoo/clear', { method: 'POST' })
    pixoo.failOn('Channel/SetBrightness', { message: 'Display busy' })

    const response = await putSettings({ clockBrightness: 65 })

    expect(response.deviceError).toContain('Display busy')
    expect(response.clockBrightness).toBe(65)
    expect(response.onDisplay).toEqual({ kind: 'unknown' })
    const saved = await settings()
    expect(saved.clockBrightness).toBe(65)
    expect(saved.onDisplay).toEqual({ kind: 'unknown' })
  })
})
