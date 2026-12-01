import { describe, expect, it } from 'vitest'
import { IMAGE_MODELS, PLANS, VIDEO_MODELS, YEARLY_DISCOUNT, inpaintCost, quote, reframeCost, sfxCost, ttsCost, upscaleCost, type GenerationInput } from './catalog'

const img = (modelId: string, resolution: '1K' | '2K' | '4K' = '1K', count = 1, references: string[] = []): GenerationInput => ({
  tool: 'image',
  prompt: 'x',
  modelId,
  ratio: '1:1',
  resolution,
  count,
  references,
})

const vid = (modelId: string, duration: number, resolution: string): GenerationInput => ({
  tool: 'video',
  prompt: 'x',
  modelId,
  ratio: '16:9',
  duration,
  resolution,
  camera: 'Libre',
  image: null,
})

describe('quote(): image generation', () => {
  it('Nano Banana 2: 7 credits per 1K image, ×1.5 at 2K, ×2 at 4K (fal surcharges, rounded up)', () => {
    expect(quote(img('nano-banana-2'))).toBe(7)
    expect(quote(img('nano-banana-2', '1K', 4))).toBe(28)
    expect(quote(img('nano-banana-2', '2K'))).toBe(11)
    expect(quote(img('nano-banana-2', '4K'))).toBe(14)
  })
  it('Nano Banana Pro: 13 credits per image up to 2K, ×2 at 4K', () => {
    expect(quote(img('nano-banana-pro'))).toBe(13)
    expect(quote(img('nano-banana-pro', '1K', 2))).toBe(26)
    expect(quote(img('nano-banana-pro', '2K'))).toBe(13)
    expect(quote(img('nano-banana-pro', '4K'))).toBe(26)
  })
  it('references use the model’s own edit price', () => {
    expect(quote(img('nano-banana-2', '1K', 1, ['data:image/png;base64,x']))).toBe(7)
  })
  it('FLUX.2 [pro] and FLUX.1 [schnell] are unchanged', () => {
    expect(quote(img('flux-2-pro'))).toBe(4)
    expect(quote(img('flux-schnell', '1K', 4))).toBe(4)
  })
  it('every image model has a price', () => {
    for (const m of IMAGE_MODELS) expect(quote(img(m.id))).toBeGreaterThan(0)
  })
})

describe('quote(): image tools', () => {
  it('edit / character: 7 credits per image', () => {
    expect(quote({ tool: 'edit', prompt: 'x', ratio: '1:1', count: 1, references: ['r'] })).toBe(7)
    expect(quote({ tool: 'edit', prompt: 'x', ratio: '1:1', count: 3, references: ['r'] })).toBe(21)
  })
  it('remove-bg unchanged at 1', () => {
    expect(quote({ tool: 'remove-bg', image: 'i' })).toBe(1)
  })
  it('inpaint: 4.3 credits per image megapixel, 5 minimum', () => {
    expect(inpaintCost(1024, 1024)).toBe(5) // 1.05 MP -> 4.5 -> min 5
    expect(inpaintCost(2048, 2048)).toBe(19) // 4.19 MP -> 18.04 -> 19
    expect(inpaintCost(1536, 1536)).toBe(11) // 2.36 MP -> 10.1 -> 11
    expect(quote({ tool: 'inpaint', prompt: 'x', image: 'i', mask: 'm', width: 2048, height: 2048 })).toBe(19)
  })
  it('relight: 9 credits', () => {
    expect(quote({ tool: 'relight', image: 'i', prompt: 'x' })).toBe(9)
  })
  it('upscale: 2.6 credits per output megapixel, 2 minimum', () => {
    // 1024×1024 ×2 = 4.19 MP -> 10.9 -> 11 ; ×4 = 16.78 MP -> 43.6 -> 44
    expect(upscaleCost(1024, 1024, 2)).toBe(11)
    expect(upscaleCost(1024, 1024, 4)).toBe(44)
    // 2048×2048 ×4 = 67.1 MP -> 174.5 -> 175
    expect(upscaleCost(2048, 2048, 4)).toBe(175)
    expect(upscaleCost(100, 100, 2)).toBe(2)
    expect(quote({ tool: 'upscale', image: 'i', factor: 2, prompt: '', width: 1024, height: 1024 })).toBe(11)
  })
})

describe('quote(): video', () => {
  it('generation models unchanged', () => {
    expect(quote(vid('seedance-1-5-pro', 5, '720p'))).toBe(30)
    expect(quote(vid('seedance-1-5-pro', 5, '1080p'))).toBe(60)
    expect(quote(vid('kling-2-5-turbo', 10, '1080p'))).toBe(80)
    expect(quote(vid('hailuo-02', 6, '768p'))).toBe(30)
    for (const m of VIDEO_MODELS) expect(quote(vid(m.id, m.durations[0], m.resolutions[0]))).toBeGreaterThan(0)
  })
  it('reframe: per started second of input, 9/s in 720p and 18/s in 1080p', () => {
    expect(reframeCost(5, '720p')).toBe(45)
    expect(reframeCost(5, '1080p')).toBe(90)
    expect(reframeCost(4.2, '720p')).toBe(45) // 4.2 s billed as 5 s
    expect(reframeCost(0.3, '720p')).toBe(9) // 1 s minimum
    expect(quote({ tool: 'reframe', video: 'v', ratio: '9:16', resolution: '1080p', duration: 10 })).toBe(180)
  })
})

describe('quote(): audio', () => {
  it('TTS: 1 credit per 100 characters, 2 minimum', () => {
    expect(ttsCost('a'.repeat(50))).toBe(2)
    expect(ttsCost('a'.repeat(250))).toBe(3)
    expect(ttsCost('a'.repeat(2000))).toBe(20)
    expect(quote({ tool: 'tts', text: 'a'.repeat(1000), voice: 'Rachel' })).toBe(10)
  })
  it('music: 9 credits', () => {
    expect(quote({ tool: 'music', prompt: 'x' })).toBe(9)
  })
  it('SFX: 1 credit per 5 s, 2 minimum', () => {
    expect(sfxCost(1)).toBe(2)
    expect(sfxCost(10)).toBe(2)
    expect(sfxCost(11)).toBe(3)
    expect(sfxCost(22)).toBe(5)
    expect(quote({ tool: 'sfx', prompt: 'x', duration: 15 })).toBe(3)
  })
})

describe('plans', () => {
  it('yearly discount is 15 %', () => {
    expect(YEARLY_DISCOUNT).toBe(0.15)
  })
  it('the cheapest credit sold (yearly Studio) stays above 0.014 EUR', () => {
    for (const p of PLANS) {
      const yearlyEurPerCredit = (p.monthlyCents * (1 - YEARLY_DISCOUNT)) / 100 / p.credits
      expect(yearlyEurPerCredit).toBeGreaterThan(0.014)
    }
  })
})
