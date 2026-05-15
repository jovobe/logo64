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
