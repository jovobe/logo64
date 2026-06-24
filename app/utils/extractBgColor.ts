export async function extractBgColor(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'

    img.onload = () => {
      const w = img.naturalWidth || 64
      const h = img.naturalHeight || 64
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(null)
        return
      }
      ctx.drawImage(img, 0, 0, w, h)

      let imageData: ImageData
      try {
        imageData = ctx.getImageData(0, 0, w, h)
      } catch {
        resolve(null)
        return
      }

      const data = imageData.data
      const patch = 4 // sample a 4×4 patch at each corner

      // Corner top-lefts in image coordinates
      const corners = [
        { x: 0, y: 0 },
        { x: w - patch, y: 0 },
        { x: 0, y: h - patch },
        { x: w - patch, y: h - patch }
      ]

      let rSum = 0, gSum = 0, bSum = 0, count = 0

      for (const { x, y } of corners) {
        for (let dy = 0; dy < patch; dy++) {
          for (let dx = 0; dx < patch; dx++) {
            const idx = ((y + dy) * w + (x + dx)) * 4
            if (data[idx + 3]! < 50) continue
            rSum += data[idx]!
            gSum += data[idx + 1]!
            bSum += data[idx + 2]!
            count++
          }
        }
      }

      if (count === 0) {
        resolve(null)
        return
      }

      const r = Math.round(rSum / count).toString(16).padStart(2, '0')
      const g = Math.round(gSum / count).toString(16).padStart(2, '0')
      const b = Math.round(bSum / count).toString(16).padStart(2, '0')
      resolve(`#${r}${g}${b}`)
    }

    img.onerror = () => resolve(null)
    img.src = src
  })
}
