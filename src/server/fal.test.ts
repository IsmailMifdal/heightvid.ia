import { describe, expect, it } from 'vitest'
import type { GenerationInput } from '~/lib/catalog'
import { buildFalRequest } from './fal'

const build = (input: GenerationInput) => buildFalRequest(input, async () => 'https://v3.fal.media/f.png')
const video = (over: object): GenerationInput => ({ tool: 'video', prompt: 'x', modelId: 'wan-2-2-turbo', ratio: '9:16', duration: 5, resolution: '720p', camera: 'Libre', image: null, ...over })

// Field names come from the endpoint typings of @fal-ai/client 1.11.
describe('buildFalRequest(): open models', () => {
  it('Wan 2.2 Turbo: vertical text-to-video, no duration field', async () => {
    const r = await build(video({}))
    expect(r.endpoint).toBe('fal-ai/wan/v2.2-a14b/text-to-video/turbo')
    expect(r.payload).toEqual({ prompt: 'x', aspect_ratio: '9:16', resolution: '720p' })
  })
  it('Wan 2.2 Turbo: image-to-video follows the start image', async () => {
    const r = await build(video({ image: 'data:image/png;base64,x' }))
    expect(r.endpoint).toBe('fal-ai/wan/v2.2-a14b/image-to-video/turbo')
    expect(r.payload).toEqual({ prompt: 'x', image_url: 'https://v3.fal.media/f.png', aspect_ratio: 'auto', resolution: '720p' })
  })
  it('other video models still send a duration', async () => {
    expect((await build(video({ modelId: 'kling-2-5-turbo', resolution: '1080p' }))).payload.duration).toBe('5')
  })
  it('Z-Image Turbo', async () => {
    const r = await build({ tool: 'image', prompt: 'x', modelId: 'z-image-turbo', ratio: '9:16', resolution: '1K', count: 2, references: [] })
    expect(r.endpoint).toBe('fal-ai/z-image/turbo')
    expect(r.payload).toEqual({ prompt: 'x', image_size: 'portrait_16_9', num_images: 2 })
  })
  it('Chatterbox sends the language as voice', async () => {
    const r = await build({ tool: 'tts', engine: 'chatterbox', text: 'Bonjour', voice: 'french' })
    expect(r.endpoint).toBe('fal-ai/chatterbox/text-to-speech/multilingual')
    expect(r.payload).toEqual({ text: 'Bonjour', voice: 'french' })
  })
  it('ACE-Step: 30 s instrumental', async () => {
    const r = await build({ tool: 'music', engine: 'ace-step', prompt: 'lofi' })
    expect(r.payload).toEqual({ prompt: 'lofi', duration: 30, instrumental: true })
  })
  it('SeedVR2 ignores the prompt', async () => {
    const r = await build({ tool: 'upscale', engine: 'seedvr2', image: 'i', factor: 4, prompt: 'ignored', width: 10, height: 10 })
    expect(r.endpoint).toBe('fal-ai/seedvr/upscale/image')
    expect(r.payload).toEqual({ image_url: 'https://v3.fal.media/f.png', upscale_factor: 4 })
  })
})
