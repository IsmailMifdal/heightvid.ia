import { IMAGE_MODELS, MUSIC_ENGINES, SHORT, TTS_ENGINES, VIDEO_MODELS, type ShortInput } from '~/lib/catalog'
import { FalError, extractOutputs, pollRaw, submit } from './fal'

/**
 * Studio Shorts: one job made of many fal requests.
 *
 *   image-i ─► video-i ─────────────┐
 *   voice-i ─► length-i (duration) ─┼─► edit ─► subtitles
 *   music ───► music-low ───────────┘
 *
 * There is no background worker: each poll of the job calls advancePipeline(), which collects
 * finished requests and submits the ones whose inputs are ready. The state is stored on the job
 * row, so an interrupted short picks up where it left off.
 */

export interface Step {
  status: 'waiting' | 'running' | 'done' | 'skipped'
  attempts: number
  statusUrl?: string
  responseUrl?: string
  submittedAt?: number
  /** Result: a file URL, or seconds for the length steps. */
  url?: string
  seconds?: number
}

export interface Pipeline {
  input: ShortInput
  steps: Record<string, Step>
}

const MAX_ATTEMPTS = 2
const STEP_TIMEOUT_MS = 30 * 60_000
const CLIP_MS = SHORT.clipSeconds * 1000
/** Silence left after each line, and shortest scene. */
const PAUSE_MS = 350
const MIN_SCENE_MS = 2500
/** A clip is replayed at most once, so a scene never exceeds two clips. */
const MAX_SCENE_MS = CLIP_MS * 2

const each = (n: number, name: string) => Array.from({ length: n }, (_, i) => `${name}-${i}`)

export function createPipeline(input: ShortInput): Pipeline {
  const n = input.scenes.length
  const names = [...each(n, 'image'), ...each(n, 'voice'), ...each(n, 'length'), ...each(n, 'video')]
  if (input.musicEngine !== 'none') names.push('music', 'music-low')
  names.push('edit')
  if (input.subtitles) names.push('subtitles')
  return { input, steps: Object.fromEntries(names.map((name) => [name, { status: 'waiting', attempts: 0 } satisfies Step])) }
}

function dependencies(name: string, p: Pipeline): string[] {
  const [kind, index] = name.split('-')
  if (name === 'music-low') return ['music']
  if (kind === 'video') return [`image-${index}`]
  if (kind === 'length') return [`voice-${index}`]
  if (name === 'subtitles') return ['edit']
  if (name === 'edit') return Object.keys(p.steps).filter((s) => s !== 'edit' && s !== 'subtitles')
  return []
}

/** The short is still worth delivering without these. */
const isOptional = (name: string) => name === 'music' || name === 'music-low' || name === 'subtitles'

const LABELS: Record<string, string> = { image: 'image', voice: 'voix', length: 'voix', video: 'animation', music: 'musique', edit: 'montage', subtitles: 'sous-titres' }
function label(name: string): string {
  const [kind, index] = name.split('-')
  return /^\d+$/.test(index ?? '') ? `${LABELS[kind]} de la scène ${Number(index) + 1}` : LABELS[kind]
}

/* ---------- Timeline ---------- */

interface Keyframe {
  url: string
  timestamp: number
  duration: number
}

/**
 * Cuts each scene to the length of its line. A line longer than the clip replays the clip,
 * so picture and voice always stay together.
 */
export function buildTimeline(p: Pipeline): { id: string; type: 'video' | 'audio'; keyframes: Keyframe[] }[] {
  const video: Keyframe[] = []
  const voice: Keyframe[] = []
  let at = 0
  p.input.scenes.forEach((_, i) => {
    const voiceMs = Math.min(MAX_SCENE_MS, Math.round((p.steps[`length-${i}`].seconds ?? 0) * 1000))
    const sceneMs = Math.min(MAX_SCENE_MS, Math.max(MIN_SCENE_MS, voiceMs + PAUSE_MS))
    const clip = p.steps[`video-${i}`].url!
    video.push({ url: clip, timestamp: at, duration: Math.min(sceneMs, CLIP_MS) })
    if (sceneMs > CLIP_MS) video.push({ url: clip, timestamp: at + CLIP_MS, duration: sceneMs - CLIP_MS })
    voice.push({ url: p.steps[`voice-${i}`].url!, timestamp: at, duration: voiceMs })
    at += sceneMs
  })
  const tracks: ReturnType<typeof buildTimeline> = [
    { id: 'video', type: 'video', keyframes: video },
    { id: 'voice', type: 'audio', keyframes: voice },
  ]
  const music = p.steps['music-low']
  if (music?.status === 'done') tracks.push({ id: 'music', type: 'audio', keyframes: [{ url: music.url!, timestamp: 0, duration: at }] })
  return tracks
}

/* ---------- One request per step ---------- */

export function buildStep(name: string, p: Pipeline): { endpoint: string; payload: Record<string, unknown> } {
  const { input, steps } = p
  const [kind, index] = name.split('-')
  const scene = input.scenes[Number(index)]

  if (name === 'music-low') {
    // The edit has no volume control: bring the music well under the voice beforehand.
    return { endpoint: 'fal-ai/ffmpeg-api/loudnorm', payload: { audio_url: steps.music.url, integrated_loudness: -30 } }
  }
  switch (kind) {
    case 'image': {
      const model = IMAGE_MODELS.find((m) => m.id === input.imageEngine)!
      const prompt = [scene.image, input.style, 'vertical composition, no text, no watermark'].filter(Boolean).join('. ')
      return {
        endpoint: model.endpoint,
        payload: model.family === 'gemini' ? { prompt, aspect_ratio: SHORT.ratio, resolution: '1K', num_images: 1 } : { prompt, image_size: { width: 720, height: 1280 }, num_images: 1 },
      }
    }
    case 'video': {
      const model = VIDEO_MODELS.find((m) => m.id === input.videoEngine)!
      const payload: Record<string, unknown> = { prompt: scene.motion || 'subtle natural movement, slow camera push-in', image_url: steps[`image-${index}`].url, aspect_ratio: SHORT.ratio, resolution: '720p' }
      if (model.id === 'seedance-1-5-pro') Object.assign(payload, { duration: String(SHORT.clipSeconds), generate_audio: false })
      return { endpoint: model.imageEndpoint, payload }
    }
    case 'voice':
      return { endpoint: TTS_ENGINES.find((e) => e.id === input.voiceEngine)!.endpoint, payload: { text: scene.voice, voice: input.voice } }
    case 'length':
      return { endpoint: 'fal-ai/ffmpeg-api/metadata', payload: { media_url: steps[`voice-${index}`].url } }
    case 'music': {
      const engine = MUSIC_ENGINES.find((e) => e.id === input.musicEngine)!
      const seconds = input.scenes.length * SHORT.clipSeconds + 5
      return { endpoint: engine.endpoint, payload: engine.id === 'ace-step' ? { prompt: input.music, duration: seconds, instrumental: true } : { prompt: input.music } }
    }
    case 'edit':
      return { endpoint: 'fal-ai/ffmpeg-api/compose', payload: { tracks: buildTimeline(p) } }
    case 'subtitles':
      return {
        endpoint: 'fal-ai/workflow-utilities/auto-subtitle',
        // Raised above the caption and buttons that TikTok and Instagram draw over the bottom.
        payload: { video_url: steps.edit.url, language: 'fr', words_per_subtitle: 3, font_size: 60, highlight_color: 'yellow', position: 'bottom', y_offset: -220 },
      }
    default:
      throw new Error(`Unknown step ${name}`)
  }
}

/** Reads a step's answer; null when it holds nothing usable. */
export function readResult(name: string, body: unknown): Pick<Step, 'url' | 'seconds'> | null {
  const b = (body ?? {}) as { media?: { duration?: unknown }; video_url?: unknown }
  if (name.startsWith('length-')) {
    const seconds = Number(b.media?.duration)
    return seconds > 0 ? { seconds } : null
  }
  if (name === 'edit') return typeof b.video_url === 'string' ? { url: b.video_url } : null
  const url = extractOutputs(body)[0]?.url
  return url ? { url } : null
}

/* ---------- Progress ---------- */

export type Advance = { state: 'running' } | { state: 'done'; url: string; withoutMusic: boolean; withoutSubtitles: boolean } | { state: 'failed'; error: string }

/** Moves the pipeline forward as far as possible right now. Mutates `p`. */
export async function advancePipeline(p: Pipeline, now = Date.now()): Promise<Advance> {
  let fatal: string | null = null

  const failed = (name: string, message: string, retry: boolean) => {
    const step = p.steps[name]
    if (retry && step.attempts < MAX_ATTEMPTS) step.status = 'waiting'
    else if (isOptional(name)) step.status = 'skipped'
    else fatal ??= `${label(name)} : ${message}`
  }

  await Promise.all(
    Object.entries(p.steps)
      .filter(([, s]) => s.status === 'running')
      .map(async ([name, step]) => {
        let result
        try {
          result = await pollRaw(step.statusUrl!, step.responseUrl!)
        } catch {
          return // network hiccup: try again on the next poll
        }
        if (result.state === 'running') {
          if (now - (step.submittedAt ?? now) > STEP_TIMEOUT_MS) failed(name, 'délai dépassé', false)
        } else if (result.state === 'failed') {
          // 422: the content itself was refused, asking again would not help.
          failed(name, result.error, result.status !== 422)
        } else {
          const value = readResult(name, result.body)
          if (value) Object.assign(step, value, { status: 'done' })
          else failed(name, 'réponse vide du modèle', true)
        }
      }),
  )
  if (fatal) return { state: 'failed', error: fatal }

  // Without the music itself there is nothing to turn down.
  if (p.steps.music?.status === 'skipped') p.steps['music-low'].status = 'skipped'

  const settled = (name: string) => p.steps[name].status === 'done' || p.steps[name].status === 'skipped'
  await Promise.all(
    Object.entries(p.steps)
      .filter(([name, s]) => s.status === 'waiting' && dependencies(name, p).every(settled))
      .map(async ([name, step]) => {
        step.attempts++
        try {
          const { endpoint, payload } = buildStep(name, p)
          const sent = await submit(endpoint, payload)
          Object.assign(step, { status: 'running', statusUrl: sent.statusUrl, responseUrl: sent.responseUrl, submittedAt: now })
        } catch (err) {
          failed(name, err instanceof FalError ? err.message : 'service injoignable', !(err instanceof FalError && err.status === 422))
        }
      }),
  )
  if (fatal) return { state: 'failed', error: fatal }

  const last = p.steps.subtitles ?? p.steps.edit
  if (last.status === 'done' || last.status === 'skipped') {
    return { state: 'done', url: (last.url ?? p.steps.edit.url)!, withoutMusic: p.steps['music-low']?.status === 'skipped', withoutSubtitles: last.status === 'skipped' }
  }
  return { state: 'running' }
}

/** What the page shows while the short is being made. */
export interface ShortProgress {
  input: ShortInput
  done: number
  total: number
  phase: string
  /** One entry per scene: its picture once ready, and whether its clip is animated. */
  scenes: { image: string | null; animated: boolean }[]
}

export function describePipeline(p: Pipeline): ShortProgress {
  const all = Object.values(p.steps)
  const pending = (prefix: string) => Object.entries(p.steps).some(([name, s]) => name.startsWith(prefix) && s.status !== 'done' && s.status !== 'skipped')
  const phase = pending('image') ? 'Création des images' : pending('video') ? 'Animation des scènes' : pending('voice') || pending('length') || pending('music') ? 'Voix et musique' : pending('edit') ? 'Montage' : pending('subtitles') ? 'Sous-titres' : 'Terminé'
  return {
    input: p.input,
    done: all.filter((s) => s.status === 'done' || s.status === 'skipped').length,
    total: all.length,
    phase,
    scenes: p.input.scenes.map((_, i) => ({ image: p.steps[`image-${i}`].url ?? null, animated: p.steps[`video-${i}`].status === 'done' })),
  }
}
