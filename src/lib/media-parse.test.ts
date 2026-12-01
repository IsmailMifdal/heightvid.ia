import { describe, expect, it } from 'vitest'
import { imageSize, mp4Duration, videoDuration, webmDuration } from './media-parse'

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const str = (s: string) => [...s].map((c) => c.charCodeAt(0))
const box = (type: string, body: number[]) => [...u32(8 + body.length), ...str(type), ...body]

function mp4(timescale: number, duration: number): Uint8Array {
  const mvhd = box('mvhd', [0, 0, 0, 0, ...u32(0), ...u32(0), ...u32(timescale), ...u32(duration), ...new Array(80).fill(0)])
  return new Uint8Array([...box('ftyp', str('isom')), ...box('free', [1, 2, 3]), ...box('moov', mvhd)])
}

function webm(seconds: number): Uint8Array {
  const f = new DataView(new ArrayBuffer(8))
  f.setFloat64(0, seconds * 1000) // ticks of 1 ms (default TimecodeScale)
  const duration = [0x44, 0x89, 0x88, ...new Uint8Array(f.buffer)]
  const scale = [0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40] // 1 000 000 ns
  const info = [0x15, 0x49, 0xa9, 0x66, 0x80 | (scale.length + duration.length), ...scale, ...duration]
  const segment = [0x18, 0x53, 0x80, 0x67, 0x80 | info.length, ...info]
  const header = [0x1a, 0x45, 0xdf, 0xa3, 0x80]
  return new Uint8Array([...header, ...segment])
}

describe('video duration', () => {
  it('reads MP4 mvhd', () => {
    expect(mp4Duration(mp4(1000, 7500))).toBe(7.5)
    expect(videoDuration(mp4(90000, 900000))).toBe(10)
  })
  it('reads WebM Info/Duration', () => {
    expect(webmDuration(webm(12.25))).toBeCloseTo(12.25)
    expect(videoDuration(webm(3))).toBeCloseTo(3)
  })
  it('returns null for unreadable data', () => {
    expect(videoDuration(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]))).toBeNull()
  })
})

describe('image size', () => {
  it('PNG', () => {
    const png = new Uint8Array([0x89, ...str('PNG'), 13, 10, 26, 10, ...u32(13), ...str('IHDR'), ...u32(1920), ...u32(1080), 8, 2, 0, 0, 0])
    expect(imageSize(png)).toEqual({ width: 1920, height: 1080 })
  })
  it('JPEG (SOF0 after an APP0 segment)', () => {
    const app0 = [0xff, 0xe0, 0, 16, ...new Array(14).fill(0)]
    const sof0 = [0xff, 0xc0, 0, 17, 8, 0x03, 0x00, 0x04, 0x00, 3, ...new Array(9).fill(0)] // 768 high, 1024 wide
    expect(imageSize(new Uint8Array([0xff, 0xd8, ...app0, ...sof0]))).toEqual({ width: 1024, height: 768 })
  })
  it('WebP VP8X', () => {
    const w = 2047, h = 1023 // stored minus one
    const bytes = new Uint8Array([...str('RIFF'), 0, 0, 0, 0, ...str('WEBP'), ...str('VP8X'), 10, 0, 0, 0, 0, 0, 0, 0, w & 255, w >> 8, 0, h & 255, h >> 8, 0])
    expect(imageSize(bytes)).toEqual({ width: 2048, height: 1024 })
  })
  it('null for unknown formats', () => {
    expect(imageSize(new Uint8Array(40))).toBeNull()
  })
})
