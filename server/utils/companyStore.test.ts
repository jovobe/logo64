import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCompanyStore } from './companyStore'

let tmpDir: string
let store: ReturnType<typeof createCompanyStore>

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'company-store-test-'))
  store = createCompanyStore(tmpDir)
})

afterEach(() => {
  rmSync(tmpDir, { recursive: true, force: true })
})

describe('CompanyStore.getAll', () => {
  it('returns an empty array when no companies exist yet', async () => {
    const companies = await store.getAll()
    expect(companies).toEqual([])
  })
})

describe('CompanyStore.create', () => {
  it('persists the company to disk and returns the record', async () => {
    const thumbnail = Buffer.from('fake-png')
    const record = await store.create({
      name: 'Acme',
      bgColor: '#ff0000',
      thumbnail,
      pixooHex: 'ff'.repeat(12288),
    })

    expect(record.id).toBeTruthy()
    expect(record.name).toBe('Acme')
    expect(record.bgColor).toBe('#ff0000')
    expect(record.logoPath).toBeTruthy()
    expect(record.createdAt).toBeTruthy()
    expect(record.updatedAt).toBeTruthy()

    const all = await store.getAll()
    expect(all).toHaveLength(1)
    expect(all[0].id).toBe(record.id)
  })
})

describe('CompanyStore.update', () => {
  it('replaces the sidecar files and pixooHex when a new logo is provided', async () => {
    const created = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      thumbnail: Buffer.from('old-png'),
      pixooHex: '00'.repeat(12288),
    })

    const newThumbnail = Buffer.from('new-png')
    const newPixooHex = 'ff'.repeat(12288)
    const updated = await store.update(created.id, { thumbnail: newThumbnail, pixooHex: newPixooHex })

    expect(updated!.pixooHex).toBe(newPixooHex)

    const { readFileSync } = await import('node:fs')
    expect(readFileSync(updated!.logoPath)).toEqual(newThumbnail)
    expect(readFileSync(updated!.logoPath.replace(/\.png$/, '.hex'), 'utf-8')).toBe(newPixooHex)
  })

  it('returns null for an unknown id', async () => {
    const result = await store.update('no-such-id', { name: 'X' })
    expect(result).toBeNull()
  })

  it('patches the name and updates updatedAt without touching logo files', async () => {
    const created = await store.create({
      name: 'Old Name',
      bgColor: '#000000',
      thumbnail: Buffer.from('fake-png'),
      pixooHex: '00'.repeat(12288),
    })
    const originalLogoPath = created.logoPath
    const originalPixooHex = created.pixooHex

    await new Promise(r => setTimeout(r, 1))
    const updated = await store.update(created.id, { name: 'New Name' })

    expect(updated).not.toBeNull()
    expect(updated!.name).toBe('New Name')
    expect(updated!.logoPath).toBe(originalLogoPath)
    expect(updated!.pixooHex).toBe(originalPixooHex)
    expect(updated!.updatedAt).not.toBe(created.updatedAt)
  })
})

describe('CompanyStore.remove', () => {
  it('removes the record from the store and deletes sidecar files', async () => {
    const created = await store.create({
      name: 'Gone Corp',
      bgColor: '#000000',
      thumbnail: Buffer.from('fake-png'),
      pixooHex: '00'.repeat(12288),
    })
    const { logoPath } = created
    const hexPath = logoPath.replace(/\.png$/, '.hex')

    const result = await store.remove(created.id)

    expect(result).toBe(true)
    expect(await store.getAll()).toHaveLength(0)

    const { existsSync } = await import('node:fs')
    expect(existsSync(logoPath)).toBe(false)
    expect(existsSync(hexPath)).toBe(false)
  })

  it('returns false for an unknown id', async () => {
    expect(await store.remove('no-such-id')).toBe(false)
  })
})

describe('CompanyStore.findById', () => {
  it('returns the record by id', async () => {
    const thumbnail = Buffer.from('fake-png')
    const created = await store.create({
      name: 'Beta Corp',
      bgColor: '#000000',
      thumbnail,
      pixooHex: '00'.repeat(12288),
    })

    const found = await store.findById(created.id)
    expect(found).not.toBeNull()
    expect(found?.id).toBe(created.id)
    expect(found?.name).toBe('Beta Corp')
  })

  it('returns null for unknown id', async () => {
    const found = await store.findById('nonexistent-id')
    expect(found).toBeNull()
  })
})
