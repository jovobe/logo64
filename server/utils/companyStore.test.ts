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
      original: Buffer.from('raw-upload')
    })

    expect(record.id).toBeTruthy()
    expect(record.name).toBe('Acme')
    expect(record.bgColor).toBe('#ff0000')
    expect(record.logoPath).toBeTruthy()
    expect(record.createdAt).toBeTruthy()
    expect(record.updatedAt).toBeTruthy()

    const all = await store.getAll()
    expect(all).toHaveLength(1)
    expect(all[0]!.id).toBe(record.id)
  })

  it('persists the border on create', async () => {
    const record = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      thumbnail: Buffer.from('fake-png'),
      pixooHex: '00'.repeat(12288),
      original: Buffer.from('orig'),
      border: 12
    })

    expect(record.border).toBe(12)
    const all = await store.getAll()
    expect(all[0]!.border).toBe(12)
  })

  it('defaults the border to 0 when not provided', async () => {
    const record = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      thumbnail: Buffer.from('fake-png'),
      pixooHex: '00'.repeat(12288),
      original: Buffer.from('orig')
    })

    expect(record.border).toBe(0)
  })

  it('persists the original upload to disk and records its path', async () => {
    const original = Buffer.from('raw-svg-bytes')
    const record = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      thumbnail: Buffer.from('fake-png'),
      pixooHex: '00'.repeat(12288),
      original
    })

    expect(record.originalPath).toBeTruthy()
    const { readFileSync } = await import('node:fs')
    expect(readFileSync(record.originalPath)).toEqual(original)
  })
  it('defaults Brightness to 100 when not provided', async () => {
    const record = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      thumbnail: Buffer.from('fake-png'),
      pixooHex: '00'.repeat(12288),
      original: Buffer.from('orig')
    })

    expect(record.brightness).toBe(100)
  })

  it('persists Brightness on create', async () => {
    await store.create({
      name: 'Acme',
      bgColor: '#000000',
      brightness: 40,
      thumbnail: Buffer.from('fake-png'),
      pixooHex: '00'.repeat(12288),
      original: Buffer.from('orig')
    })

    const all = await store.getAll()
    expect(all[0]!.brightness).toBe(40)
  })

  it('reads a persisted Company without Brightness as 100', async () => {
    const { writeFileSync } = await import('node:fs')
    const legacy = {
      id: 'legacy-1',
      name: 'Old',
      bgColor: '#000000',
      border: 0,
      logoPath: join(tmpDir, 'logos', 'legacy-1.png'),
      pixooHex: '00'.repeat(12288),
      createdAt: 't',
      updatedAt: 't'
    }
    writeFileSync(join(tmpDir, 'companies.json'), JSON.stringify([legacy]))

    expect((await store.getAll())[0]!.brightness).toBe(100)
    expect((await store.findById('legacy-1'))!.brightness).toBe(100)
  })
})

describe('CompanyStore.update', () => {
  it('replaces the sidecar files and pixooHex when a new logo is provided', async () => {
    const created = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      thumbnail: Buffer.from('old-png'),
      pixooHex: '00'.repeat(12288),
      original: Buffer.from('old-orig')
    })

    const newThumbnail = Buffer.from('new-png')
    const newPixooHex = 'ff'.repeat(12288)
    const updated = await store.update(created.id, { thumbnail: newThumbnail, pixooHex: newPixooHex })

    expect(updated!.pixooHex).toBe(newPixooHex)

    const { readFileSync } = await import('node:fs')
    expect(readFileSync(updated!.logoPath)).toEqual(newThumbnail)
    expect(readFileSync(updated!.logoPath.replace(/\.png$/, '.hex'), 'utf-8')).toBe(newPixooHex)
  })

  it('overwrites the stored original when a new logo is provided', async () => {
    const created = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      thumbnail: Buffer.from('old-png'),
      pixooHex: '00'.repeat(12288),
      original: Buffer.from('old-orig')
    })

    const newOriginal = Buffer.from('new-orig')
    const updated = await store.update(created.id, {
      thumbnail: Buffer.from('new-png'),
      pixooHex: 'ff'.repeat(12288),
      original: newOriginal
    })

    const { readFileSync } = await import('node:fs')
    expect(readFileSync(updated!.originalPath)).toEqual(newOriginal)
  })

  it('leaves the stored original untouched when no new logo is provided', async () => {
    const original = Buffer.from('keep-orig')
    const created = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      thumbnail: Buffer.from('png'),
      pixooHex: '00'.repeat(12288),
      original
    })

    await store.update(created.id, { name: 'Renamed' })

    const { readFileSync } = await import('node:fs')
    expect(readFileSync(created.originalPath)).toEqual(original)
  })

  it('does not fabricate an originalPath when a legacy record is updated without a new logo', async () => {
    // Seed a pre-feature record that has no originalPath / .orig file.
    const { writeFileSync, mkdirSync } = await import('node:fs')
    mkdirSync(join(tmpDir, 'logos'), { recursive: true })
    const legacy = {
      id: 'legacy-1',
      name: 'Old',
      bgColor: '#000000',
      logoPath: join(tmpDir, 'logos', 'legacy-1.png'),
      pixooHex: '00'.repeat(12288),
      createdAt: 't',
      updatedAt: 't'
    }
    writeFileSync(join(tmpDir, 'companies.json'), JSON.stringify([legacy]))

    const updated = await store.update('legacy-1', { bgColor: '#ff8800' })

    // Must stay absent — a fabricated path would point at a non-existent .orig
    // and break the next reprocess.
    expect(updated!.originalPath).toBeUndefined()
  })

  it('persists a changed border on update', async () => {
    const created = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      border: 0,
      thumbnail: Buffer.from('png'),
      pixooHex: '00'.repeat(12288),
      original: Buffer.from('orig')
    })

    const updated = await store.update(created.id, { border: 8 })

    expect(updated!.border).toBe(8)
    const all = await store.getAll()
    expect(all.find(c => c.id === created.id)!.border).toBe(8)
  })

  it('persists a changed Brightness on update', async () => {
    const created = await store.create({
      name: 'Acme',
      bgColor: '#000000',
      thumbnail: Buffer.from('png'),
      pixooHex: '00'.repeat(12288),
      original: Buffer.from('orig')
    })

    await store.update(created.id, { brightness: 25 })

    expect((await store.findById(created.id))!.brightness).toBe(25)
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
      original: Buffer.from('orig')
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
      original: Buffer.from('orig')
    })
    const { logoPath, originalPath } = created
    const hexPath = logoPath.replace(/\.png$/, '.hex')

    const result = await store.remove(created.id)

    expect(result).toBe(true)
    expect(await store.getAll()).toHaveLength(0)

    const { existsSync } = await import('node:fs')
    expect(existsSync(logoPath)).toBe(false)
    expect(existsSync(hexPath)).toBe(false)
    expect(existsSync(originalPath)).toBe(false)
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
      original: Buffer.from('orig')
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
