import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll } from 'vitest'
import { startFakePixoo, type FakePixoo } from './fakePixoo'

/**
 * An isolated data dir and a fake Pixoo for an e2e test file, torn down after
 * the file. Call at module top level, before `setup()`, so the spawned Nuxt
 * server inherits `PIXOO_DATA_DIR` and `PIXOO_IP`.
 */
export async function startDeviceTestEnv(name: string): Promise<FakePixoo> {
  const dataDir = mkdtempSync(join(tmpdir(), `pixoo-e2e-${name}-`))
  process.env.PIXOO_DATA_DIR = dataDir
  const pixoo = await startFakePixoo()
  process.env.PIXOO_IP = pixoo.address

  afterAll(async () => {
    await pixoo.close()
    rmSync(dataDir, { recursive: true, force: true })
  })
  return pixoo
}
