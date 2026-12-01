/**
 * Minimal, dependency-free readers for the metadata the server bills on:
 * video duration (MP4/MOV `mvhd` box, WebM `Info/Duration`) and image size (PNG, JPEG, WebP).
 * They only read headers, never decode media. Each returns null when the file can't be read.
 */

/* ---------------- Video duration ---------------- */

function ascii(bytes: Uint8Array, at: number, len: number): string {
  return String.fromCharCode(...bytes.subarray(at, at + len))
}

/** Seconds, from the movie header of an ISO-BMFF file (MP4, MOV, M4V). */
export function mp4Duration(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  function findBox(type: string, start: number, end: number): { start: number; end: number } | null {
    let pos = start
    while (pos + 8 <= end) {
      let size = view.getUint32(pos)
      let header = 8
      if (size === 1) {
        if (pos + 16 > end) return null
        size = Number(view.getBigUint64(pos + 8))
        header = 16
      } else if (size === 0) {
        size = end - pos
      }
      if (size < header) return null
      if (ascii(bytes, pos + 4, 4) === type) return { start: pos + header, end: Math.min(end, pos + size) }
      pos += size
    }
    return null
  }

  const moov = findBox('moov', 0, bytes.length)
  if (!moov) return null
  const mvhd = findBox('mvhd', moov.start, moov.end)
  if (!mvhd || mvhd.end - mvhd.start < 20) return null
  const version = view.getUint8(mvhd.start)
  let timescale: number
  let duration: number
  if (version === 1) {
    if (mvhd.end - mvhd.start < 32) return null
    timescale = view.getUint32(mvhd.start + 20)
    duration = Number(view.getBigUint64(mvhd.start + 24))
  } else {
    timescale = view.getUint32(mvhd.start + 12)
    duration = view.getUint32(mvhd.start + 16)
  }
  if (!timescale || !Number.isFinite(duration)) return null
  return duration / timescale
}

/** Reads an EBML variable-length integer. `keepMarker` keeps the length bits (element IDs). */
function vint(bytes: Uint8Array, pos: number, keepMarker: boolean): { value: number; length: number } | null {
  const first = bytes[pos]
  if (first === undefined || first === 0) return null
  let length = 1
  while (length <= 8 && !(first & (0x80 >> (length - 1)))) length++
  if (length > 8 || pos + length > bytes.length) return null
  let value = keepMarker ? first : first & (0xff >> length)
  for (let i = 1; i < length; i++) value = value * 256 + bytes[pos + i]
  return { value, length }
}

const EBML_SEGMENT = 0x18538067
const EBML_INFO = 0x1549a966
const EBML_TIMECODE_SCALE = 0x2ad7b1
const EBML_DURATION = 0x4489

/** Seconds, from Segment/Info of a WebM/Matroska file. Recorder files without a Duration return null. */
export function webmDuration(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  function children(start: number, end: number, visit: (id: number, dataStart: number, dataEnd: number) => boolean | void) {
    let pos = start
    while (pos < end) {
      const id = vint(bytes, pos, true)
      if (!id) return
      const size = vint(bytes, pos + id.length, false)
      if (!size) return
      const dataStart = pos + id.length + size.length
      // All-ones size = "unknown" (live streams): treat as running to the end.
      const unknown = size.value === 2 ** (7 * size.length) - 1
      const dataEnd = unknown ? end : Math.min(end, dataStart + size.value)
      if (visit(id.value, dataStart, dataEnd) === true) return
      pos = dataEnd
    }
  }

  let result: number | null = null
  children(0, bytes.length, (id, s, e) => {
    if (id !== EBML_SEGMENT) return
    children(s, e, (cid, cs, ce) => {
      if (cid !== EBML_INFO) return
      let scale = 1_000_000 // nanoseconds per tick, Matroska default
      let duration: number | null = null
      children(cs, ce, (iid, is, ie) => {
        if (iid === EBML_TIMECODE_SCALE) {
          let v = 0
          for (let i = is; i < ie; i++) v = v * 256 + bytes[i]
          scale = v
        } else if (iid === EBML_DURATION) {
          duration = ie - is === 4 ? view.getFloat32(is) : ie - is === 8 ? view.getFloat64(is) : null
        }
      })
      if (duration !== null && Number.isFinite(duration)) result = ((duration as number) * scale) / 1e9
      return true
    })
    return true
  })
  return result
}

export function videoDuration(bytes: Uint8Array): number | null {
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return webmDuration(bytes)
  return mp4Duration(bytes)
}

/* ---------------- Image size ---------------- */

export function imageSize(bytes: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const n = bytes.length

  // PNG: signature, then IHDR width/height.
  if (n >= 24 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === 'PNG' && ascii(bytes, 12, 4) === 'IHDR') {
    return { width: view.getUint32(16), height: view.getUint32(20) }
  }

  // JPEG: walk markers until a start-of-frame.
  if (n >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let pos = 2
    while (pos + 9 < n) {
      if (bytes[pos] !== 0xff) return null
      const marker = bytes[pos + 1]
      if (marker === 0xff) {
        pos++
        continue
      }
      const len = view.getUint16(pos + 2)
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
      if (isSof) return { height: view.getUint16(pos + 5), width: view.getUint16(pos + 7) }
      pos += 2 + len
    }
    return null
  }

  // WebP: RIFF container with a VP8, VP8L or VP8X first chunk.
  if (n >= 30 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    const chunk = ascii(bytes, 12, 4)
    if (chunk === 'VP8 ') return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff }
    if (chunk === 'VP8L') {
      const b = view.getUint32(21, true)
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 }
    }
    if (chunk === 'VP8X') {
      const w = bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)
      const h = bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)
      return { width: w + 1, height: h + 1 }
    }
  }
  return null
}
