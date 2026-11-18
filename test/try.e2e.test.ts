import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { setup, $fetch, fetch } from '@nuxt/test-utils/e2e'
import { startFakePixoo } from './support/fakePixoo'

// Isolated data dir and a fake device, both set before setup() so the spawned
// server process inherits them.
const dataDir = mkdtempSync(join(tmpdir(), 'pixoo-e2e-try-'))
process.env.PIXOO_DATA_DIR = dataDir
const pixoo = await startFakePixoo()
process.env.PIXOO_IP = pixoo.address

afterAll(async () => {
  await pixoo.close()
  rmSync(dataDir, { recursive: true, force: true })
})

interface Company {
  id: string
  name: string
  bgColor: string
  border: number
  brightness: number
  pixooHex: string
  updatedAt: string
}

const BLUE = { r: 0, g: 0, b: 255 }

function solidPng(color: { r: number, g: number, b: number }) {
  return sharp({ create: { width: 64, height: 64, channels: 3, background: color } }).png().toBuffer()
}

async function createCompany(name: string): Promise<Company> {
  const form = new FormData()
  form.append('name', name)
  form.append('bgColor', '#000000')
  form.append('brightness', '80')
  form.append('logo', new Blob([await solidPng(BLUE)], { type: 'image/png' }), 'logo.png')
  return $fetch<Company>('/api/companies', { method: 'POST', body: form })
}

async function onDisplay() {
  const settings = await $fetch<{ onDisplay: unknown }>('/api/settings')
  return settings.onDisplay
}

const listCompanies = () => $fetch<Company[]>('/api/companies')
const show = (companyId: string) => $fetch('/api/pixoo/show', { method: 'POST', body: { companyId } })
const clear = () => $fetch('/api/pixoo/clear', { method: 'POST' })
const tryDraft = (body: Record<string, unknown> | FormData) => $fetch('/api/pixoo/try', { method: 'POST', body })
const cancelTry = () => $fetch('/api/pixoo/try/cancel', { method: 'POST' })

/** The RGB of panel pixel (x, y) in the last Logo the device was sent. */
function sentPixel(x: number, y: number): [number, number, number] {
  const gif = pixoo.commands.findLast(c => c.Command === 'Draw/SendHttpGif')
  const rgb = Buffer.from(gif!.PicData as string, 'base64')
  const i = (y * 64 + x) * 3
  return [rgb[i]!, rgb[i + 1]!, rgb[i + 2]!]
}

describe('Try on device (e2e, fake Pixoo)', async () => {
  await setup({ setupTimeout: 240_000 })

  beforeEach(() => pixoo.reset())

  it('shows an uploaded draft at its Brightness and creates no Company', async () => {
    const before = await listCompanies()
    const form = new FormData()
    form.append('bgColor', '#ff0000')
    form.append('border', '4')
    form.append('brightness', '30')
    form.append('logo', new Blob([await solidPng(BLUE)], { type: 'image/png' }), 'draft.png')

    await tryDraft(form)

    expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness', 'Draw/ResetHttpGifId', 'Draw/SendHttpGif'])
    expect(pixoo.commands[0]).toMatchObject({ Brightness: 30 })
    // Border 4 on a red Background: the corner is Background, the centre is the logo.
    expect(sentPixel(0, 0)).toEqual([255, 0, 0])
    expect(sentPixel(32, 32)).toEqual([0, 0, 255])
    expect(await listCompanies()).toEqual(before)
  })

  it('uses a Company\'s stored original with the draft\'s settings, leaving the Company unchanged', async () => {
    const company = await createCompany('Stored Co')
    const stored = (await listCompanies()).find(c => c.id === company.id)

    await tryDraft({ companyId: company.id, bgColor: '#00ff00', border: 4, brightness: 25 })

    expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness', 'Draw/ResetHttpGifId', 'Draw/SendHttpGif'])
    expect(pixoo.commands[0]).toMatchObject({ Brightness: 25 })
    expect(sentPixel(0, 0)).toEqual([0, 255, 0])
    expect(sentPixel(32, 32)).toEqual([0, 0, 255])
    expect((await listCompanies()).find(c => c.id === company.id)).toEqual(stored)
  })

  it('records the previous On Display as returnTo, and keeps it across repeated Trys', async () => {
    const shown = await createCompany('Shown Before Try Co')
    const drafted = await createCompany('Drafted Co')
    await show(shown.id)

    await tryDraft({ companyId: drafted.id, brightness: 10 })
    expect(await onDisplay()).toEqual({ kind: 'try', returnTo: { kind: 'company', companyId: shown.id } })

    await tryDraft({ companyId: drafted.id, brightness: 90 })
    expect(await onDisplay()).toEqual({ kind: 'try', returnTo: { kind: 'company', companyId: shown.id } })
  })

  it('returns to the clock when Tried from a Cleared display', async () => {
    const drafted = await createCompany('Tried After Clear Co')
    await clear()

    await tryDraft({ companyId: drafted.id })

    expect(await onDisplay()).toEqual({ kind: 'try', returnTo: { kind: 'clock' } })
  })

  it('turns returnTo into unknown when the returnTo Company is deleted', async () => {
    const shown = await createCompany('Deleted Return Co')
    const drafted = await createCompany('Still Drafted Co')
    await show(shown.id)
    await tryDraft({ companyId: drafted.id })

    await $fetch(`/api/companies/${shown.id}`, { method: 'DELETE' })

    expect(await onDisplay()).toEqual({ kind: 'try', returnTo: { kind: 'unknown' } })
  })

  it('answers 502 and sets On Display to unknown when a device command fails', async () => {
    const drafted = await createCompany('Failing Try Co')
    await clear()
    pixoo.failOn('Channel/SetBrightness')

    const response = await fetch('/api/pixoo/try', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId: drafted.id })
    })

    expect(response.status).toBe(502)
    expect(await onDisplay()).toEqual({ kind: 'unknown' })
  })

  it('answers 400 without a logo or companyId, and 404 for an unknown companyId', async () => {
    const noSource = await fetch('/api/pixoo/try', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brightness: 50 })
    })
    const unknown = await fetch('/api/pixoo/try', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId: 'nope' })
    })

    expect(noSource.status).toBe(400)
    expect(unknown.status).toBe(404)
    expect(pixoo.commands).toEqual([])
  })

  it('treats an empty or null Brightness as not provided, falling back to the Company\'s', async () => {
    const company = await createCompany('Fallback Brightness Co')

    const form = new FormData()
    form.append('companyId', company.id)
    form.append('brightness', '')
    await tryDraft(form)
    expect(pixoo.commands[0]).toMatchObject({ Command: 'Channel/SetBrightness', Brightness: 80 })
    pixoo.reset()

    await tryDraft({ companyId: company.id, brightness: null })
    expect(pixoo.commands[0]).toMatchObject({ Command: 'Channel/SetBrightness', Brightness: 80 })
  })

  it('answers 400 for a non-numeric Brightness, without touching the device', async () => {
    const company = await createCompany('Bad Try Brightness Co')

    const response = await fetch('/api/pixoo/try', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId: company.id, brightness: 'dim' })
    })

    expect(response.status).toBe(400)
    expect(pixoo.commands).toEqual([])
  })

  describe('Cancel Try', () => {
    it('Shows the returnTo Company again and puts it On Display', async () => {
      const shown = await createCompany('Returned To Co')
      const drafted = await createCompany('Cancelled Draft Co')
      await show(shown.id)
      await tryDraft({ companyId: drafted.id, brightness: 10 })
      pixoo.reset()

      await cancelTry()

      expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness', 'Draw/ResetHttpGifId', 'Draw/SendHttpGif'])
      expect(pixoo.commands[0]).toMatchObject({ Brightness: 80 })
      expect(pixoo.commands[2]).toMatchObject({ PicData: Buffer.from(shown.pixooHex, 'hex').toString('base64') })
      expect(await onDisplay()).toEqual({ kind: 'company', companyId: shown.id })
    })

    it('Clears to the clock when the Try began from the clock', async () => {
      const drafted = await createCompany('Tried From Clock Co')
      await clear()
      await tryDraft({ companyId: drafted.id })
      pixoo.reset()

      await cancelTry()

      expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness', 'Channel/SetIndex'])
      expect(await onDisplay()).toEqual({ kind: 'clock' })
    })

    it('Clears to the clock when the Try began from an unknown display', async () => {
      const drafted = await createCompany('Tried From Unknown Co')
      await clear()
      pixoo.failOn('Channel/SetIndex')
      await clear().catch(() => {})
      expect(await onDisplay()).toEqual({ kind: 'unknown' })
      pixoo.reset()
      await tryDraft({ companyId: drafted.id })
      pixoo.reset()

      await cancelTry()

      expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness', 'Channel/SetIndex'])
      expect(await onDisplay()).toEqual({ kind: 'clock' })
    })

    it('Clears when the returnTo Company was deleted', async () => {
      const shown = await createCompany('Deleted Before Cancel Co')
      const drafted = await createCompany('Draft Outliving Co')
      await show(shown.id)
      await tryDraft({ companyId: drafted.id })
      await $fetch(`/api/companies/${shown.id}`, { method: 'DELETE' })
      pixoo.reset()

      await cancelTry()

      expect(pixoo.commandNames()).toEqual(['Channel/SetBrightness', 'Channel/SetIndex'])
      expect(await onDisplay()).toEqual({ kind: 'clock' })
    })

    it('sends no device commands when no Try is On Display', async () => {
      const shown = await createCompany('Not Tried Co')
      await show(shown.id)
      pixoo.reset()

      await cancelTry()

      expect(pixoo.commands).toEqual([])
      expect(await onDisplay()).toEqual({ kind: 'company', companyId: shown.id })
    })
  })
})
