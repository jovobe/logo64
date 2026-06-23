import { join } from 'node:path'
import { createCompanyStore } from './companyStore'

const dataDir = process.env.PIXOO_DATA_DIR ?? join(process.cwd(), 'data')

export const companyStore = createCompanyStore(dataDir)
