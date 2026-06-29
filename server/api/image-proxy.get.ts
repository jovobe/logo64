// Same-origin proxy for cross-origin logos. The client cannot read pixels from
// a canvas tainted by a cross-origin image, so it routes the logo through here:
// we fetch the bytes server-side and return them from our own origin, letting
// the client build a File for the upload path (and un-tainting the canvas so the
// pipette and Match work). Safety bar matches the create route's URL fetch:
// validate the upstream is an image and cap the response size. No extra SSRF
// hardening in this pass.
const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB

export default defineEventHandler(async (event) => {
  const url = getQuery(event).url
  if (typeof url !== 'string' || !url.trim()) {
    throw createError({ statusCode: 400, message: 'url query parameter is required' })
  }

  let res: Response
  try {
    res = await fetch(url)
  } catch (err) {
    throw createError({
      statusCode: 422,
      message: `Could not fetch image: ${err instanceof Error ? err.message : String(err)}`
    })
  }
  if (!res.ok) throw createError({ statusCode: 422, message: `Could not fetch image: HTTP ${res.status}` })

  const contentType = res.headers.get('content-type') ?? ''
  if (!contentType.startsWith('image/')) {
    throw createError({ statusCode: 422, message: `Upstream response is not an image (content-type "${contentType}")` })
  }

  const buffer = Buffer.from(await res.arrayBuffer())
  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw createError({ statusCode: 413, message: `Image exceeds the ${MAX_IMAGE_BYTES} byte limit` })
  }

  setHeader(event, 'Content-Type', contentType)
  return buffer
})
