import { imageSize, videoDuration } from '~/lib/media-parse'
import { ValidationError } from './validate-error'

/**
 * Server-side measurements used for pricing. The client shows an estimate, but the amount
 * charged always comes from the file itself, read here.
 */

const MAX_REMOTE_BYTES = 60 * 1024 * 1024

/** Remote files are only fetched from fal's own CDN (results of earlier generations), never arbitrary hosts. */
export function isFalMediaUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && (url.hostname === 'fal.media' || url.hostname.endsWith('.fal.media'))
  } catch {
    return false
  }
}

/** Local mode: a result's public address may be private to its owner, so read it from the model server. */
function localMedia(value: string): string | null {
  const prefix = process.env.LOCAL_MEDIA_URL
  if (!prefix || !value.startsWith(prefix)) return null
  const name = value.slice(prefix.length)
  return /^[0-9a-f]{32}\.[a-z0-9]+$/.test(name) ? `${process.env.FAL_REST_URL}/media/${name}` : null
}

async function readBytes(value: string): Promise<Uint8Array> {
  const data = /^data:[\w.+-]+\/[\w.+-]+;base64,(.+)$/s.exec(value)
  if (data) return new Uint8Array(Buffer.from(data[1], 'base64'))
  const local = localMedia(value)
  if (!local && !isFalMediaUrl(value)) throw new ValidationError('Ce fichier ne peut pas être analysé : importez-le depuis votre appareil.')

  const res = await fetch(local ?? value)
  if (!res.ok || !res.body) throw new ValidationError('Fichier introuvable : importez-le depuis votre appareil.')
  const declared = Number(res.headers.get('content-length') ?? 0)
  if (declared > MAX_REMOTE_BYTES) throw new ValidationError('Fichier trop lourd pour être traité.')
  const chunks: Uint8Array[] = []
  let total = 0
  const reader = res.body.getReader()
  for (;;) {
    const { done, value: chunk } = await reader.read()
    if (done) break
    total += chunk.byteLength
    if (total > MAX_REMOTE_BYTES) {
      await reader.cancel()
      throw new ValidationError('Fichier trop lourd pour être traité.')
    }
    chunks.push(chunk)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.byteLength
  }
  return out
}

export async function measureVideoSeconds(value: string): Promise<number> {
  const seconds = videoDuration(await readBytes(value))
  if (seconds === null || !(seconds > 0)) throw new ValidationError('Durée de la vidéo illisible. Utilisez un fichier MP4 ou MOV.')
  return seconds
}

export async function measureImage(value: string): Promise<{ width: number; height: number }> {
  const size = imageSize(await readBytes(value))
  if (!size || size.width < 1 || size.height < 1) throw new ValidationError('Dimensions de l’image illisibles. Utilisez un fichier JPG, PNG ou WebP.')
  return size
}
