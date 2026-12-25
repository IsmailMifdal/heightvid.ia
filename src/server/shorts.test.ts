import { afterEach, describe, expect, it, vi } from 'vitest'
import { quote, type ShortInput } from '~/lib/catalog'
import { parseScript } from './script'
import { advancePipeline, buildStep, buildTimeline, createPipeline, describePipeline, type Pipeline } from './shorts'
import { prepareGeneration } from './validate'

const scene = (i: number) => ({ voice: `Phrase ${i}`, image: `picture ${i}`, motion: '' })
const input = (over: Partial<ShortInput> = {}): ShortInput => ({
  tool: 'short',
  scenes: [scene(0), scene(1), scene(2)],
  style: 'cinematic',
  imageEngine: 'z-image-turbo',
  videoEngine: 'wan-2-2-turbo',
  voiceEngine: 'chatterbox',
  voice: 'french',
  musicEngine: 'ace-step',
  music: 'lofi',
  subtitles: true,
  ...over,
})

/** Fake fal queue: every request completes on the next poll. `fail` decides which ones error. */
function fakeFal(fail: (endpoint: string, nth: number) => number | null = () => null) {
  const sent: { endpoint: string; payload: Record<string, unknown> }[] = []
  const seen: Record<string, number> = {}
  vi.stubGlobal('fetch', async (url: string, init?: { method?: string; body?: string }) => {
    const path = url.replace('https://queue.fal.run/', '')
    if (init?.method === 'POST') {
      sent.push({ endpoint: path, payload: JSON.parse(init.body!) })
      const id = `https://queue.fal.run/r/${sent.length - 1}`
      return Response.json({ request_id: 'x', status_url: `${id}/status`, response_url: id })
    }
    if (path.endsWith('/status')) return Response.json({ status: 'COMPLETED' })
    const n = Number(path.split('/')[1])
    const { endpoint } = sent[n]
    seen[endpoint] = (seen[endpoint] ?? 0) + 1
    const status = fail(endpoint, seen[endpoint])
    if (status) return Response.json({ detail: 'boom' }, { status })
    const file = `https://v3.fal.media/${n}`
    if (endpoint.endsWith('metadata')) return Response.json({ media: { duration: 3, url: file } })
    if (endpoint.endsWith('compose')) return Response.json({ video_url: `${file}.mp4` })
    if (/video|subtitle/.test(endpoint)) return Response.json({ video: { url: `${file}.mp4` } })
    if (/speech|audio|loudnorm/.test(endpoint)) return Response.json({ audio: { url: `${file}.mp3` } })
    return Response.json({ images: [{ url: `${file}.png` }] })
  })
  return sent
}

async function run(p: Pipeline) {
  for (let i = 0; i < 20; i++) {
    const r = await advancePipeline(p)
    if (r.state !== 'running') return r
  }
  throw new Error('pipeline never settled')
}

afterEach(() => vi.unstubAllGlobals())

describe('short pricing', () => {
  it('low-cost engines: 3 scenes = 40 credits, 2 scenes fit the 30 welcome credits with the script', () => {
    expect(quote(input())).toBe(40)
    expect(quote(input({ scenes: [scene(0), scene(1)] })) + 1).toBeLessThanOrEqual(30)
  })
  it('premium engines cost more', () => {
    // 21 images + 45 clips + 6 voices + 9 music + 1 edit
    expect(quote(input({ imageEngine: 'nano-banana-2', videoEngine: 'seedance-1-5-pro', voiceEngine: 'elevenlabs', voice: 'Rachel', musicEngine: 'lyria2' }))).toBe(82)
  })
})

describe('short pipeline', () => {
  it('runs every step in order and delivers the subtitled video', async () => {
    const sent = fakeFal()
    const p = createPipeline(input())
    const r = await run(p)
    expect(r).toMatchObject({ state: 'done', withoutMusic: false, withoutSubtitles: false })
    // 3 images, 3 voices, 3 lengths, 3 clips, music ×2, edit, subtitles
    expect(sent).toHaveLength(16)
    expect(sent.at(-2)!.endpoint).toBe('fal-ai/ffmpeg-api/compose')
    expect(sent.at(-1)).toMatchObject({ endpoint: 'fal-ai/workflow-utilities/auto-subtitle', payload: { language: 'fr' } })
    expect(describePipeline(p)).toMatchObject({ done: 16, total: 16, phase: 'Terminé' })
  })

  it('survives being saved and reloaded between polls', async () => {
    const sent = fakeFal()
    let p = createPipeline(input())
    let r = await advancePipeline(p)
    while (r.state === 'running') {
      p = JSON.parse(JSON.stringify(p)) as Pipeline
      r = await advancePipeline(p)
    }
    expect(r.state).toBe('done')
    expect(sent).toHaveLength(16)
  })

  it('retries a failed step once', async () => {
    const sent = fakeFal((endpoint, nth) => (endpoint.includes('z-image') && nth === 1 ? 500 : null))
    expect((await run(createPipeline(input()))).state).toBe('done')
    expect(sent).toHaveLength(17)
  })

  it('fails with a clear message when a required step keeps failing', async () => {
    fakeFal((endpoint) => (endpoint.includes('image-to-video') ? 500 : null))
    const r = await run(createPipeline(input()))
    expect(r).toMatchObject({ state: 'failed', error: expect.stringMatching(/^animation de la scène \d : boom$/) })
  })

  it('does not retry refused content', async () => {
    const sent = fakeFal((endpoint) => (endpoint.includes('z-image') ? 422 : null))
    expect((await run(createPipeline(input()))).state).toBe('failed')
    expect(sent.filter((s) => s.endpoint.includes('z-image'))).toHaveLength(3)
  })

  it('delivers without music when only the music fails', async () => {
    const sent = fakeFal((endpoint) => (endpoint.includes('ace-step') ? 500 : null))
    expect(await run(createPipeline(input()))).toMatchObject({ state: 'done', withoutMusic: true })
    const tracks = sent.find((s) => s.endpoint.endsWith('compose'))!.payload.tracks as { id: string }[]
    expect(tracks.map((t) => t.id)).toEqual(['video', 'voice'])
  })

  it('delivers the plain edit when subtitles fail', async () => {
    fakeFal((endpoint) => (endpoint.includes('subtitle') ? 500 : null))
    expect(await run(createPipeline(input()))).toMatchObject({ state: 'done', withoutSubtitles: true, url: expect.stringContaining('.mp4') })
  })
})

describe('short timeline', () => {
  const timeline = (seconds: number[]) => {
    const p = createPipeline(input({ musicEngine: 'none' }))
    seconds.forEach((s, i) => {
      Object.assign(p.steps[`length-${i}`], { status: 'done', seconds: s })
      p.steps[`video-${i}`].url = `v${i}`
      p.steps[`voice-${i}`].url = `a${i}`
    })
    return buildTimeline(p)
  }
  it('cuts scenes to the voice, with no gap or overlap between pictures', () => {
    const [video, voice] = timeline([3, 1, 4])
    expect(video.keyframes).toEqual([
      { url: 'v0', timestamp: 0, duration: 3350 },
      { url: 'v1', timestamp: 3350, duration: 2500 }, // short line: 2.5 s minimum
      { url: 'v2', timestamp: 5850, duration: 4350 },
    ])
    expect(voice.keyframes.map((k) => k.timestamp)).toEqual([0, 3350, 5850])
  })
  it('replays the clip when the line is longer than it', () => {
    const [video, voice] = timeline([6, 3, 3])
    expect(video.keyframes.slice(0, 3)).toEqual([
      { url: 'v0', timestamp: 0, duration: 5000 },
      { url: 'v0', timestamp: 5000, duration: 1350 },
      { url: 'v1', timestamp: 6350, duration: 3350 },
    ])
    expect(voice.keyframes[1].timestamp).toBe(6350)
  })
})

describe('short requests', () => {
  it('asks for vertical pictures and silent vertical clips', () => {
    const p = createPipeline(input({ videoEngine: 'seedance-1-5-pro' }))
    p.steps['image-0'].url = 'https://v3.fal.media/i.png'
    expect(buildStep('image-0', p).payload.image_size).toEqual({ width: 720, height: 1280 })
    expect(buildStep('video-0', p).payload).toMatchObject({ aspect_ratio: '9:16', generate_audio: false, duration: '5' })
  })
  it('validates scenes and forces French on Chatterbox', async () => {
    await expect(prepareGeneration({ ...input(), scenes: [scene(0)] })).rejects.toThrow(/2 à 6/)
    await expect(prepareGeneration({ ...input(), scenes: [scene(0), { voice: 'a'.repeat(81), image: 'x', motion: '' }] })).rejects.toThrow(/80/)
    expect(await prepareGeneration({ ...input(), voice: 'english' })).toMatchObject({ voice: 'french' })
  })
})

describe('script parsing', () => {
  it('reads JSON surrounded by text and trims long lines', () => {
    const s = parseScript('Voici :\n```json\n' + JSON.stringify({ style: 's', music: 'm', scenes: [{ voice: 'a'.repeat(200), image: 'i', motion: 'm' }, { voice: 'b', image: 'j' }] }) + '\n```', 3)
    expect(s?.scenes).toHaveLength(2)
    expect(s?.scenes[0].voice).toHaveLength(80)
  })
  it('rejects unusable answers', () => {
    expect(parseScript('désolé', 3)).toBeNull()
    expect(parseScript('{"scenes":[]}', 3)).toBeNull()
  })
})
