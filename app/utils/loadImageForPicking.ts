/**
 * Pulls a (possibly cross-origin) logo URL into a local `File` by routing it
 * through the same-origin image-proxy. Dropping the result into the upload path
 * un-taints the preview canvas, so the pipette and Match work again.
 */
export async function loadImageForPicking(url: string, fetcher = fetch): Promise<File> {
  const res = await fetcher(`/api/image-proxy?url=${encodeURIComponent(url)}`)
  if (!res.ok) throw new Error(`Could not load image for picking (HTTP ${res.status})`)
  const blob = await res.blob()
  return new File([blob], fileNameFromUrl(url, blob.type), { type: blob.type })
}

const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/gif': 'gif'
}

/** Best-effort file name from a URL's path basename, ignoring the query string. */
function fileNameFromUrl(url: string, contentType: string): string {
  try {
    const path = new URL(url).pathname
    const base = path.slice(path.lastIndexOf('/') + 1)
    if (base) return base
  } catch {
    // fall through to the content-type fallback below
  }
  return `logo.${EXTENSION_BY_TYPE[contentType] ?? 'png'}`
}
