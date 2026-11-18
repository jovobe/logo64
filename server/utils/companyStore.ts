import { mkdirSync, readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { DEFAULT_BRIGHTNESS } from '../../app/utils/brightness'

export interface CompanyRecord {
  id: string
  name: string
  bgColor: string
  border: number
  /** Device backlight while Shown, 1–100. */
  brightness: number
  logoPath: string
  originalPath: string
  pixooHex: string
  createdAt: string
  updatedAt: string
}

type CreateInput = {
  name: string
  bgColor?: string
  border?: number
  brightness?: number
  thumbnail: Buffer
  pixooHex: string
  original: Buffer
}

type UpdateInput = {
  name?: string
  bgColor?: string
  border?: number
  brightness?: number
  thumbnail?: Buffer
  pixooHex?: string
  original?: Buffer
}

export function createCompanyStore(dataDir: string) {
  const logosDir = join(dataDir, 'logos')
  const companiesFile = join(dataDir, 'companies.json')

  function ensureDirs() {
    mkdirSync(logosDir, { recursive: true })
  }

  function readAll(): CompanyRecord[] {
    if (!existsSync(companiesFile)) return []
    const records = JSON.parse(readFileSync(companiesFile, 'utf-8')) as Partial<CompanyRecord>[]
    // Companies persisted before Brightness existed read as full Brightness.
    return records.map(r => ({ ...r, brightness: r.brightness ?? DEFAULT_BRIGHTNESS }) as CompanyRecord)
  }

  function writeAll(records: CompanyRecord[]) {
    writeFileSync(companiesFile, JSON.stringify(records, null, 2), 'utf-8')
  }

  async function getAll(): Promise<CompanyRecord[]> {
    return readAll()
  }

  async function findById(id: string): Promise<CompanyRecord | null> {
    const all = readAll()
    return all.find(c => c.id === id) ?? null
  }

  async function create(input: CreateInput): Promise<CompanyRecord> {
    ensureDirs()
    const id = randomUUID()
    const now = new Date().toISOString()
    const pngPath = join(logosDir, `${id}.png`)
    const hexPath = join(logosDir, `${id}.hex`)
    const originalPath = join(logosDir, `${id}.orig`)

    writeFileSync(pngPath, input.thumbnail)
    writeFileSync(hexPath, input.pixooHex, 'utf-8')
    writeFileSync(originalPath, input.original)

    const record: CompanyRecord = {
      id,
      name: input.name,
      bgColor: input.bgColor ?? '#000000',
      border: input.border ?? 0,
      brightness: input.brightness ?? DEFAULT_BRIGHTNESS,
      logoPath: pngPath,
      originalPath,
      pixooHex: input.pixooHex,
      createdAt: now,
      updatedAt: now
    }

    const all = readAll()
    all.push(record)
    writeAll(all)

    return record
  }

  async function update(id: string, input: UpdateInput): Promise<CompanyRecord | null> {
    const all = readAll()
    const idx = all.findIndex(c => c.id === id)
    if (idx === -1) return null

    const existing = all[idx]!
    const now = new Date().toISOString()

    if (input.thumbnail && input.pixooHex) {
      writeFileSync(existing.logoPath, input.thumbnail)
      writeFileSync(existing.logoPath.replace(/\.png$/, '.hex'), input.pixooHex, 'utf-8')
    }

    let originalPath = existing.originalPath
    if (input.original) {
      originalPath = existing.originalPath ?? existing.logoPath.replace(/\.png$/, '.orig')
      writeFileSync(originalPath, input.original)
    }

    const updated: CompanyRecord = {
      ...existing,
      name: input.name ?? existing.name,
      bgColor: input.bgColor ?? existing.bgColor,
      border: input.border ?? existing.border,
      brightness: input.brightness ?? existing.brightness,
      pixooHex: input.pixooHex ?? existing.pixooHex,
      originalPath,
      updatedAt: now
    }

    all[idx] = updated
    writeAll(all)
    return updated
  }

  async function remove(id: string): Promise<boolean> {
    const all = readAll()
    const idx = all.findIndex(c => c.id === id)
    if (idx === -1) return false

    const record = all[idx]!
    const hexPath = record.logoPath.replace(/\.png$/, '.hex')
    const originalPath = record.originalPath ?? record.logoPath.replace(/\.png$/, '.orig')
    if (existsSync(record.logoPath)) unlinkSync(record.logoPath)
    if (existsSync(hexPath)) unlinkSync(hexPath)
    if (existsSync(originalPath)) unlinkSync(originalPath)

    all.splice(idx, 1)
    writeAll(all)
    return true
  }

  return { getAll, findById, create, update, remove }
}
