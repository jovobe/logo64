#!/usr/bin/env bun
// Generates the project mark (a 3×3 pixel grid whose lit cells form an "L")
// as the favicon set, the README logo and the GitHub social preview image.
// Run after changing the mark: `bun run scripts/generate-icons.ts`.
// The header mark in app/components/AppLogo.vue uses the same geometry.
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'

const GREEN = '#22c55e'
const DIM_OPACITY = 0.3
/** Lit cells as [column, row]: the left column and the bottom row. */
const LIT = new Set(['0,0', '0,1', '0,2', '1,2', '2,2'])

/**
 * The mark as SVG, laid out on whole pixels for a `size`×`size` canvas so it
 * stays crisp when rasterised at exactly that size.
 */
export function markSvg(size: number, { background }: { background?: string } = {}): string {
  const gap = Math.max(1, Math.round(size / 18))
  const cell = Math.floor((size - 2 * gap) / 3)
  const offset = Math.floor((size - (3 * cell + 2 * gap)) / 2)
  const radius = size <= 16 ? 0 : Math.round(cell * 0.2 * 10) / 10
  let rects = ''
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const lit = LIT.has(`${col},${row}`)
      rects += `<rect x="${offset + col * (cell + gap)}" y="${offset + row * (cell + gap)}" width="${cell}" height="${cell}" rx="${radius}" fill="${GREEN}"${lit ? '' : ` fill-opacity="${DIM_OPACITY}"`}/>`
    }
  }
  const bg = background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">${bg}${rects}</svg>\n`
}

const png = (svg: string) => sharp(Buffer.from(svg)).png().toBuffer()

/** An .ico holding one PNG image per size (supported by every current browser). */
async function ico(sizes: number[]): Promise<Buffer> {
  const images = await Promise.all(sizes.map(size => png(markSvg(size))))
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  sizes.forEach((size, i) => {
    const entry = 6 + 16 * i
    header.writeUInt8(size >= 256 ? 0 : size, entry)
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(images[i]!.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += images[i]!.length
  })
  return Buffer.concat([header, ...images])
}

async function socialPreview(): Promise<Buffer> {
  const width = 1280
  const height = 640
  const mark = 220
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="${width}" height="${height}" fill="#0f172a"/>
    <g transform="translate(110 ${(height - mark) / 2})">${markSvg(mark).replace(/<\/?svg[^>]*>/g, '')}</g>
    <text x="390" y="320" font-family="DejaVu Sans, Arial, sans-serif" font-size="112" font-weight="700" fill="#f8fafc">logo64</text>
    <text x="394" y="388" font-family="DejaVu Sans, Arial, sans-serif" font-size="34" fill="#94a3b8">Company logos for your 64×64 pixel display</text>
  </svg>`
  return sharp(Buffer.from(svg)).png().toBuffer()
}

if (import.meta.main) {
  writeFileSync('public/favicon.svg', markSvg(64))
  writeFileSync('public/favicon.ico', await ico([16, 32, 48]))
  writeFileSync('public/apple-touch-icon.png', await png(markSvg(180, { background: '#0f172a' })))
  writeFileSync('docs/images/logo.svg', markSvg(128))
  writeFileSync('docs/images/social-preview.png', await socialPreview())
  console.log('Wrote public/favicon.{svg,ico}, public/apple-touch-icon.png, docs/images/{logo.svg,social-preview.png}')
}
