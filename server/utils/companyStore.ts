import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

export interface CompanyRecord {
  id: string
  name: string
  bgColor: string
  logoPath: string
  pixooHex: string
  createdAt: string
  updatedAt: string
}

type CreateInput = {
  name: string
  bgColor?: string
  thumbnail: Buffer
  pixooHex: string
}

export function createCompanyStore(dataDir: string) {
  const logosDir = join(dataDir, 'logos')
  const companiesFile = join(dataDir, 'companies.json')

  function ensureDirs() {
    mkdirSync(logosDir, { recursive: true })
  }

  function readAll(): CompanyRecord[] {
    if (!existsSync(companiesFile)) return []
    return JSON.parse(readFileSync(companiesFile, 'utf-8')) as CompanyRecord[]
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

    writeFileSync(pngPath, input.thumbnail)
    writeFileSync(hexPath, input.pixooHex, 'utf-8')

    const record: CompanyRecord = {
      id,
      name: input.name,
      bgColor: input.bgColor ?? '#000000',
      logoPath: pngPath,
      pixooHex: input.pixooHex,
      createdAt: now,
      updatedAt: now,
    }

    const all = readAll()
    all.push(record)
    writeAll(all)

    return record
  }

  return { getAll, findById, create }
}
