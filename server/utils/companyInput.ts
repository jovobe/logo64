import { existsSync, readFileSync } from 'node:fs'
import type { H3Event } from 'h3'
import { clampBorder } from '../../app/utils/letterboxRect'
import { clampBrightness } from '../../app/utils/brightness'
import type { CompanyRecord } from './companyStore'

/**
 * Company fields as a form sent them, multipart (with an uploaded `logo`) or
 * JSON (with a `logoUrl`). Absent fields are `undefined`; numbers are clamped.
 */
export interface CompanyInput {
  multipart: boolean
  name?: string
  bgColor?: string
  border?: number
  brightness?: number
  /** Id of an existing Company the draft starts from (Try). */
  companyId?: string
  /** A newly uploaded or fetched image; `undefined` when none was given. */
  image?: Buffer
}

/** Read Company fields from a request; 400/422 on malformed parts or an unusable image. */
export async function readCompanyInput(event: H3Event): Promise<CompanyInput> {
  const contentType = getHeader(event, 'content-type') ?? ''

  if (contentType.includes('multipart/form-data')) {
    const parts = await readMultipartFormData(event)
    if (!parts) throw createError({ statusCode: 400, message: 'Invalid multipart data' })
    const field = (name: string) => parts.find(p => p.name === name)?.data.toString('utf8')

    const borderRaw = field('border')
    const brightnessRaw = field('brightness')
    const filePart = parts.find(p => p.name === 'logo')
    let image: Buffer | undefined
    if (filePart) {
      try {
        assertLogoMimeType(filePart.type ?? '')
      } catch (err) {
        throw createError({ statusCode: 422, message: err instanceof Error ? err.message : String(err) })
      }
      image = Buffer.from(filePart.data)
    }

    return {
      multipart: true,
      name: field('name'),
      bgColor: field('bgColor'),
      border: borderRaw === undefined ? undefined : clampBorder(Number(borderRaw)),
      brightness: brightnessRaw === undefined ? undefined : clampBrightness(Number(brightnessRaw)),
      companyId: field('companyId'),
      image
    }
  }

  const body = (await readBody<{
    name?: string
    logoUrl?: string
    bgColor?: string
    border?: number
    brightness?: number
    companyId?: string
  }>(event)) ?? {}

  let image: Buffer | undefined
  if (body.logoUrl?.trim()) {
    try {
      const res = await fetch(body.logoUrl)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      image = Buffer.from(await res.arrayBuffer())
    } catch (err) {
      throw createError({
        statusCode: 422,
        message: `Could not fetch image: ${err instanceof Error ? err.message : String(err)}`
      })
    }
  }

  return {
    multipart: false,
    name: body.name,
    bgColor: body.bgColor,
    border: body.border === undefined ? undefined : clampBorder(Number(body.border)),
    brightness: body.brightness === undefined ? undefined : clampBrightness(Number(body.brightness)),
    companyId: body.companyId,
    image
  }
}

/** Run the Logo pipeline, mapping image failures to 422. */
export async function renderLogo(image: Buffer, bgColor: string, border: number) {
  try {
    return await logoPipeline(image, bgColor, border)
  } catch (err) {
    throw createError({
      statusCode: 422,
      message: `Image processing failed: ${err instanceof Error ? err.message : String(err)}`
    })
  }
}

/**
 * The image a Company's Logo is rendered from: its stored original, or, for
 * legacy records that never stored one, its baked thumbnail.
 */
export function readCompanySource(company: CompanyRecord): { image: Buffer, isLegacyThumbnail: boolean } {
  if (company.originalPath && existsSync(company.originalPath)) {
    return { image: readFileSync(company.originalPath), isLegacyThumbnail: false }
  }
  return { image: readFileSync(company.logoPath), isLegacyThumbnail: true }
}
