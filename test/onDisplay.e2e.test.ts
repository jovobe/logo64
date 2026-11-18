import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { setup, $fetch, fetch, startServer, stopServer } from '@nuxt/test-utils/e2e'
import { startFakePixoo } from './support/fakePixoo'

// Isolated data dir and a fake device, both set before setup() so the spawned
// server process inherits them.
const dataDir = mkdtempSync(join(tmpdir(), 'pixoo-e2e-ondisplay-'))
process.env.PIXOO_DATA_DIR = dataDir
const pixoo = await startFakePixoo()
process.env.PIXOO_IP = pixoo.address

afterAll(async () => {
  await pixoo.close()
  rmSync(dataDir, { recursive: true, force: true })
})

interface Company {
  id: string
}

type OnDisplay
  = | { kind: 'company', companyId: string }
    | { kind: 'clock' }
    | { kind: 'unknown' }

async function createCompany(name: string): Promise<Company> {
  const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 0, g: 0, b: 255 } } })
    .png()
    .toBuffer()
  const form = new FormData()
  form.append('name', name)
  form.append('bgColor', '#000000')
  form.append('logo', new Blob([png], { type: 'image/png' }), 'logo.png')
  return $fetch<Company>('/api/companies', { method: 'POST', body: form })
}

async function onDisplay(): Promise<OnDisplay> {
  const settings = await $fetch<{ onDisplay: OnDisplay }>('/api/settings')
  return settings.onDisplay
}

const show = (companyId: string) => $fetch('/api/pixoo/show', { method: 'POST', body: { companyId } })
const clear = () => $fetch('/api/pixoo/clear', { method: 'POST' })

describe('On Display (e2e, fake Pixoo)', async () => {
  await setup({ setupTimeout: 240_000 })

  beforeEach(() => pixoo.reset())

  it('is unknown before the app has sent anything', async () => {
    expect(await onDisplay()).toEqual({ kind: 'unknown' })
  })

  it('becomes the Company after a successful Show, and the clock after a successful Clear', async () => {
    const company = await createCompany('Shown Co')

    await show(company.id)
    expect(await onDisplay()).toEqual({ kind: 'company', companyId: company.id })

    await clear()
    expect(await onDisplay()).toEqual({ kind: 'clock' })
  })

  it('becomes unknown when a device command fails during Show', async () => {
    const company = await createCompany('Failing Show Co')
    await clear()
    pixoo.failOn('Draw/SendHttpGif')

    const response = await fetch('/api/pixoo/show', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId: company.id })
    })

    expect(response.status).toBe(502)
    expect(await onDisplay()).toEqual({ kind: 'unknown' })
  })

  it('becomes unknown when a device command fails during Clear', async () => {
    const company = await createCompany('Before Failing Clear Co')
    await show(company.id)
    pixoo.failOn('Channel/SetIndex')

    const response = await fetch('/api/pixoo/clear', { method: 'POST' })

    expect(response.status).toBe(502)
    expect(await onDisplay()).toEqual({ kind: 'unknown' })
  })

  it('becomes unknown, without touching the device, when the On Display Company is deleted', async () => {
    const company = await createCompany('Deleted Co')
    await show(company.id)
    pixoo.reset()

    await $fetch(`/api/companies/${company.id}`, { method: 'DELETE' })

    expect(pixoo.commands).toEqual([])
    expect(await onDisplay()).toEqual({ kind: 'unknown' })
  })

  it('is unchanged when another Company is deleted', async () => {
    const shown = await createCompany('Kept On Display Co')
    const other = await createCompany('Other Co')
    await show(shown.id)
    pixoo.reset()

    await $fetch(`/api/companies/${other.id}`, { method: 'DELETE' })

    expect(pixoo.commands).toEqual([])
    expect(await onDisplay()).toEqual({ kind: 'company', companyId: shown.id })
  })

  // Last: restarts the server under test.
  it('survives a server restart, as does the Clock Brightness', async () => {
    const company = await createCompany('Persisted Co')
    await show(company.id)
    await $fetch('/api/settings', { method: 'PUT', body: { clockBrightness: 37 } })

    await stopServer()
    await startServer()

    const settings = await $fetch<{ onDisplay: OnDisplay, clockBrightness: number }>('/api/settings')
    expect(settings.onDisplay).toEqual({ kind: 'company', companyId: company.id })
    expect(settings.clockBrightness).toBe(37)
  })
})
