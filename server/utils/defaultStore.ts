import { join } from 'node:path'
import { createCompanyStore } from './companyStore'

const dataDir = join(process.cwd(), '../data')

export const companyStore = createCompanyStore(dataDir)
