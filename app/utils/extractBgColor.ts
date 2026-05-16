function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  let h = 0
  let s = 0

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
      case g: h = ((b - r) / d + 2) / 6; break
      case b: h = ((r - g) / d + 4) / 6; break
    }
  }

  return [h * 360, s * 100, l * 100]
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100
  l /= 100
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)
    return Math.round(255 * color).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

export async function extractBgColor(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'

    img.onload = () => {
      const size = 48
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) { resolve(null); return }
      ctx.drawImage(img, 0, 0, size, size)

      let imageData: ImageData
      try {
        imageData = ctx.getImageData(0, 0, size, size)
      } catch {
        resolve(null)
        return
      }

      const data = imageData.data
      const hues: number[] = []
      let totalLuminance = 0
      let count = 0

      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 50) continue
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        const [h, s] = rgbToHsl(r, g, b)
        totalLuminance += 0.299 * r + 0.587 * g + 0.114 * b
        count++
        if (s > 25) hues.push(h)
      }

      if (count === 0) { resolve('#000000'); return }

      const avgLuminance = totalLuminance / count

      if (hues.length > count * 0.25) {
        hues.sort((a, b) => a - b)
        const medianHue = hues[Math.floor(hues.length / 2)]
        resolve(hslToHex(medianHue, 70, 12))
      } else {
        resolve(avgLuminance > 140 ? '#000000' : '#ffffff')
      }
    }

    img.onerror = () => resolve(null)
    img.src = src
  })
}
