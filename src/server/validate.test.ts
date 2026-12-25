import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { quote } from '~/lib/catalog'
import { prepareGeneration } from './validate'

const dataUri = (file: string, type: string) => `data:${type};base64,${readFileSync(new URL(`./__fixtures__/${file}`, import.meta.url)).toString('base64')}`

describe('prepareGeneration(): pricing inputs come from the file, not the client', () => {
  it('reframe: a forged 1-second duration is replaced by the real 4.2 s (billed 5 s)', async () => {
    const input = await prepareGeneration({ tool: 'reframe', video: dataUri('clip-4.2s.mp4', 'video/mp4'), ratio: '9:16', resolution: '720p', duration: 1 })
    expect(input.tool === 'reframe' && input.duration).toBeCloseTo(4.2, 1)
    expect(quote(input)).toBe(45)
  })

  it('upscale: forged 1×1 dimensions are replaced by the real 256×320', async () => {
    const input = await prepareGeneration({ tool: 'upscale', engine: 'clarity', image: dataUri('img-256x320.png', 'image/png'), factor: 4, prompt: '', width: 1, height: 1 })
    expect(input.tool === 'upscale' && [input.width, input.height]).toEqual([256, 320])
    expect(quote(input)).toBe(4)
  })

  it('relight: forged dimensions are replaced by the real ones', async () => {
    const input = await prepareGeneration({ tool: 'relight', prompt: 'x', image: dataUri('img-256x320.png', 'image/png'), width: 1, height: 1 })
    expect(input.tool === 'relight' && [input.width, input.height]).toEqual([256, 320])
  })

  it('Chatterbox: texts over 300 characters are refused', async () => {
    await expect(prepareGeneration({ tool: 'tts', engine: 'chatterbox', voice: 'french', text: 'a'.repeat(301) })).rejects.toThrow(/300/)
  })

  it('inpaint: forged dimensions are replaced by the real ones', async () => {
    const png = dataUri('img-256x320.png', 'image/png')
    const input = await prepareGeneration({ tool: 'inpaint', prompt: 'x', image: png, mask: png, width: 99999, height: 99999 })
    expect(input.tool === 'inpaint' && [input.width, input.height]).toEqual([256, 320])
    expect(quote(input)).toBe(5)
  })

  it('reframe: arbitrary remote URLs are refused (only fal CDN results can be fetched)', async () => {
    await expect(prepareGeneration({ tool: 'reframe', video: 'https://example.org/v.mp4', ratio: '9:16', resolution: '720p' })).rejects.toThrow(/importez-le/)
  })

  it('reframe: unreadable files are refused', async () => {
    await expect(prepareGeneration({ tool: 'reframe', video: 'data:video/mp4;base64,AAAA', ratio: '9:16', resolution: '720p' })).rejects.toThrow(/Durée/)
  })
})
