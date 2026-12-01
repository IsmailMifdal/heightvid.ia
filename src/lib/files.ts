/** Browser-side helpers turning picked files into data URIs the server can forward to fal. */

const MAX_BYTES = 4 * 1024 * 1024

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image illisible.'))
    img.src = src
  })
}

/** Downscales large images (longest side ≤ maxSide) so uploads stay under the 4 MB request limit. */
export async function imageToDataUri(file: File, maxSide = 2048): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choisissez une image (JPG, PNG ou WebP).')
  const original = await readAsDataUrl(file)
  const img = await loadImage(original)
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
  if (scale === 1 && file.size <= MAX_BYTES * 0.7) return original
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.naturalWidth * scale)
  canvas.height = Math.round(img.naturalHeight * scale)
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  const keepAlpha = file.type === 'image/png' || file.type === 'image/webp'
  return canvas.toDataURL(keepAlpha ? 'image/png' : 'image/jpeg', 0.9)
}

export async function videoToDataUri(file: File): Promise<string> {
  if (!file.type.startsWith('video/')) throw new Error('Choisissez une vidéo (MP4, MOV ou WebM).')
  if (file.size > MAX_BYTES) throw new Error('Vidéo trop lourde : 4 Mo maximum. Raccourcissez-la ou compressez-la.')
  return readAsDataUrl(file)
}

export { loadImage }
