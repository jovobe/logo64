const ALLOWED = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])

export function assertLogoMimeType(mimeType: string): void {
  if (!ALLOWED.has(mimeType)) {
    throw new Error(
      `Unsupported file type "${mimeType}". Accepted types: PNG, JPG, WebP, SVG.`,
    )
  }
}
