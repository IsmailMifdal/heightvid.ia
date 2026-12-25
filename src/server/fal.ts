import {
  CAMERA_PRESETS,
  IMAGE_EDIT,
  IMAGE_MODELS,
  IMAGE_SIZE_BY_RATIO,
  IMAGE_TOOLS,
  MUSIC_ENGINES,
  MUSIC_SECONDS,
  REFRAME,
  SFX,
  TTS_ENGINES,
  UPSCALERS,
  VIDEO_MODELS,
  type GenerationInput,
} from '~/lib/catalog'

/**
 * fal.ai queue API, called with plain fetch (same protocol as @fal-ai/client):
 *   POST {QUEUE}/{endpoint}               -> { request_id, status_url, response_url }
 *   GET  status_url                        -> { status: IN_QUEUE | IN_PROGRESS | COMPLETED }
 *   GET  response_url                      -> model output, or an HTTP error with { detail }
 * FAL_QUEUE_URL / FAL_REST_URL can point at a local fake for tests.
 */
const QUEUE = () => process.env.FAL_QUEUE_URL ?? 'https://queue.fal.run'
const REST = () => process.env.FAL_REST_URL ?? 'https://rest.fal.ai'

export const falConfigured = () => Boolean(process.env.FAL_KEY)
export const localModels = () => Boolean(process.env.LOCAL_MEDIA_URL)

function headers(json = true): Record<string, string> {
  return {
    Authorization: `Key ${process.env.FAL_KEY}`,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  }
}

export class FalError extends Error {
  /** `status`: HTTP status of fal's answer, when there was one. */
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
  }
}

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => '')
  try {
    const body = JSON.parse(text) as { detail?: unknown; message?: string }
    if (typeof body.detail === 'string') return body.detail
    if (Array.isArray(body.detail)) return body.detail.map((d: { msg?: string }) => d.msg ?? JSON.stringify(d)).join('; ')
    if (body.message) return body.message
  } catch {
    // not JSON
  }
  return text.slice(0, 300) || `HTTP ${res.status}`
}

/* ---------- Uploads: data URIs from the browser go to fal storage first ---------- */

function parseDataUri(uri: string): { type: string; bytes: Blob } {
  const m = /^data:([\w.+-]+\/[\w.+-]+);base64,(.+)$/s.exec(uri)
  if (!m) throw new FalError('Fichier invalide.')
  return { type: m[1], bytes: new Blob([Buffer.from(m[2], 'base64')], { type: m[1] }) }
}

export async function upload(value: string): Promise<string> {
  if (/^https:\/\//.test(value)) return value // already hosted (e.g. a previous result)
  const { type, bytes } = parseDataUri(value)
  const ext = type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'bin'
  const init = await fetch(`${REST()}/storage/upload/initiate?storage_type=fal-cdn-v3`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ content_type: type, file_name: `upload-${Date.now()}.${ext}` }),
  })
  if (!init.ok) throw new FalError(`Envoi du fichier refusé : ${await readError(init)}`)
  const { upload_url, file_url } = (await init.json()) as { upload_url: string; file_url: string }
  const put = await fetch(upload_url, { method: 'PUT', headers: { 'Content-Type': type }, body: bytes })
  if (!put.ok) throw new FalError(`Envoi du fichier échoué (HTTP ${put.status}).`)
  return file_url
}

/* ---------- Mapping a validated request to a fal endpoint + payload ---------- */

export interface FalRequest {
  endpoint: string
  modelName: string
  payload: Record<string, unknown>
  count: number
  ratio: string | null
  tags: string[]
  prompt: string
}

/** Studio Shorts is a pipeline of several requests, see shorts.ts. */
export async function buildFalRequest(input: Exclude<GenerationInput, { tool: 'short' }>, uploadToFal: (value: string) => Promise<string> = upload): Promise<FalRequest> {
  switch (input.tool) {
    case 'image': {
      const model = IMAGE_MODELS.find((m) => m.id === input.modelId) ?? IMAGE_MODELS[0]
      const refs = model.editEndpoint ? await Promise.all(input.references.map(uploadToFal)) : []
      const endpoint = refs.length > 0 && model.editEndpoint ? model.editEndpoint : model.endpoint
      const payload: Record<string, unknown> = { prompt: input.prompt }
      if (model.family === 'gemini') {
        Object.assign(payload, { aspect_ratio: input.ratio, resolution: input.resolution, num_images: input.count })
      } else {
        payload.image_size = IMAGE_SIZE_BY_RATIO[input.ratio]
        if (model.maxImages > 1) payload.num_images = input.count
        if (model.id === 'flux-schnell') payload.num_inference_steps = 4
      }
      if (refs.length > 0) payload.image_urls = refs
      return { endpoint, modelName: model.name, payload, count: input.count, ratio: input.ratio, tags: [input.resolution, ...(refs.length ? ['Référence'] : [])], prompt: input.prompt }
    }
    case 'edit': {
      const refs = await Promise.all(input.references.map(uploadToFal))
      return {
        endpoint: IMAGE_EDIT.endpoint,
        modelName: IMAGE_EDIT.name,
        payload: { prompt: input.prompt, image_urls: refs, num_images: input.count, aspect_ratio: input.ratio },
        count: input.count,
        ratio: input.ratio,
        tags: [`${refs.length} réf.`],
        prompt: input.prompt,
      }
    }
    case 'inpaint': {
      const [image_url, mask_url] = await Promise.all([uploadToFal(input.image), uploadToFal(input.mask)])
      return { endpoint: IMAGE_TOOLS.inpaint.endpoint, modelName: IMAGE_TOOLS.inpaint.name, payload: { prompt: input.prompt, image_url, mask_url }, count: 1, ratio: null, tags: ['Inpaint', `${input.width}×${input.height}`], prompt: input.prompt }
    }
    case 'upscale': {
      const image_url = await uploadToFal(input.image)
      const engine = UPSCALERS.find((e) => e.id === input.engine) ?? UPSCALERS[0]
      const payload: Record<string, unknown> = { image_url, upscale_factor: input.factor }
      if (engine.usesPrompt && input.prompt) payload.prompt = input.prompt
      return { endpoint: engine.endpoint, modelName: engine.name, payload, count: 1, ratio: null, tags: [`×${input.factor}`, `${input.width * input.factor}×${input.height * input.factor}`], prompt: input.prompt || 'Upscale' }
    }
    case 'relight': {
      const image_url = await uploadToFal(input.image)
      return { endpoint: IMAGE_TOOLS.relight.endpoint, modelName: IMAGE_TOOLS.relight.name, payload: { image_url, prompt: input.prompt }, count: 1, ratio: null, tags: ['Relight', `${input.width}×${input.height}`], prompt: input.prompt }
    }
    case 'remove-bg': {
      const image_url = await uploadToFal(input.image)
      return { endpoint: IMAGE_TOOLS.removeBg.endpoint, modelName: IMAGE_TOOLS.removeBg.name, payload: { image_url, refine_foreground: true }, count: 1, ratio: null, tags: ['Détourage'], prompt: 'Suppression de l’arrière-plan' }
    }
    case 'video': {
      const model = VIDEO_MODELS.find((m) => m.id === input.modelId) ?? VIDEO_MODELS[0]
      const camera = CAMERA_PRESETS.find((c) => c.label === input.camera)
      const prompt = camera?.prompt ? `${input.prompt}. ${camera.prompt}` : input.prompt
      const image_url = input.image ? await uploadToFal(input.image) : null
      const payload: Record<string, unknown> = { prompt }
      // Wan turbo has a fixed clip length and no duration field.
      if (model.id !== 'wan-2-2-turbo') payload.duration = String(input.duration)
      if (image_url) payload.image_url = image_url
      if (model.id === 'seedance-1-5-pro') {
        Object.assign(payload, { aspect_ratio: image_url ? 'auto' : input.ratio, resolution: input.resolution })
        if (input.camera === 'Statique') payload.camera_fixed = true
      } else if (model.id === 'kling-2-5-turbo') {
        if (!image_url) payload.aspect_ratio = input.ratio
      } else if (model.id === 'wan-2-2-turbo') {
        Object.assign(payload, { aspect_ratio: image_url ? 'auto' : input.ratio, resolution: input.resolution })
      }
      return {
        endpoint: image_url ? model.imageEndpoint : model.textEndpoint,
        modelName: model.name,
        payload,
        count: 1,
        ratio: image_url && model.id !== 'hailuo-02' ? null : input.ratio,
        tags: [`${input.duration} s`, input.resolution, input.camera, ...(image_url ? ['Image de départ'] : [])],
        prompt: input.prompt,
      }
    }
    case 'reframe': {
      const video_url = await uploadToFal(input.video)
      return { endpoint: REFRAME.endpoint, modelName: REFRAME.name, payload: { video_url, aspect_ratio: input.ratio, resolution: input.resolution }, count: 1, ratio: input.ratio, tags: [`${Math.ceil(input.duration)} s`, input.resolution], prompt: `Recadrage en ${input.ratio}` }
    }
    case 'tts': {
      const engine = TTS_ENGINES.find((e) => e.id === input.engine) ?? TTS_ENGINES[0]
      const label = engine.voices.find((v) => v.id === input.voice)?.label ?? input.voice
      return { endpoint: engine.endpoint, modelName: engine.name, payload: { text: input.text, voice: input.voice }, count: 1, ratio: null, tags: [label], prompt: input.text }
    }
    case 'music': {
      const engine = MUSIC_ENGINES.find((e) => e.id === input.engine) ?? MUSIC_ENGINES[0]
      const payload: Record<string, unknown> = { prompt: input.prompt }
      if (engine.id === 'ace-step') Object.assign(payload, { duration: MUSIC_SECONDS, instrumental: true })
      return { endpoint: engine.endpoint, modelName: engine.name, payload, count: 1, ratio: null, tags: ['Musique'], prompt: input.prompt }
    }
    case 'sfx':
      return { endpoint: SFX.endpoint, modelName: SFX.name, payload: { text: input.prompt, duration_seconds: input.duration }, count: 1, ratio: null, tags: [`${input.duration} s`], prompt: input.prompt }
  }
}

/* ---------- Queue ---------- */

export interface Submitted {
  requestId: string
  statusUrl: string
  responseUrl: string
}

export async function submit(endpoint: string, payload: Record<string, unknown>): Promise<Submitted> {
  const res = await fetch(`${QUEUE()}/${endpoint}`, { method: 'POST', headers: headers(), body: JSON.stringify(payload) })
  if (!res.ok) throw new FalError(await readError(res), res.status)
  const body = (await res.json()) as { request_id: string; status_url: string; response_url: string }
  return { requestId: body.request_id, statusUrl: body.status_url, responseUrl: body.response_url }
}

export interface Output {
  /** `mock` = demo mode placeholder, rendered client-side. */
  type: 'image' | 'video' | 'audio' | 'file' | 'mock'
  url: string
  contentType?: string
}

/** Collects every `{ url }` file object in a model output, typed by content type or field name. */
export function extractOutputs(value: unknown, key = ''): Output[] {
  if (Array.isArray(value)) return value.flatMap((v) => extractOutputs(v, key))
  if (!value || typeof value !== 'object') return []
  const obj = value as Record<string, unknown>
  if (typeof obj.url === 'string' && /^https?:\/\//.test(obj.url)) {
    const ct = typeof obj.content_type === 'string' ? obj.content_type : undefined
    const hint = `${ct ?? ''} ${key} ${obj.url}`.toLowerCase()
    const type: Output['type'] = /image|\.(png|jpe?g|webp|gif)\b/.test(hint)
      ? 'image'
      : /video|\.(mp4|mov|webm)\b/.test(hint)
        ? 'video'
        : /audio|\.(mp3|wav|ogg|m4a|flac)\b/.test(hint)
          ? 'audio'
          : 'file'
    return [{ type, url: obj.url, contentType: ct }]
  }
  return Object.entries(obj).flatMap(([k, v]) => (k === 'mask_image' ? [] : extractOutputs(v, k)))
}

type Pending = { state: 'running'; progress: 'queued' | 'processing' }
export type RawPoll = Pending | { state: 'done'; body: unknown } | { state: 'failed'; error: string; status: number }
export type Poll = Pending | { state: 'done'; outputs: Output[] } | { state: 'failed'; error: string }

export async function poll(statusUrl: string, responseUrl: string): Promise<Poll> {
  const result = await pollRaw(statusUrl, responseUrl)
  if (result.state !== 'done') return result
  const outputs = extractOutputs(result.body)
  if (outputs.length === 0) return { state: 'failed', error: 'Le modèle n’a renvoyé aucun fichier.' }
  return { state: 'done', outputs }
}

/** Same as poll(), with the model's raw answer: some utilities return text or numbers, not files. */
export async function pollRaw(statusUrl: string, responseUrl: string): Promise<RawPoll> {
  const res = await fetch(statusUrl, { headers: headers(false) })
  if (!res.ok) {
    // 4xx on the status URL means the request is gone; rate limits and 5xx are transient.
    if (res.status >= 500 || res.status === 429) return { state: 'running', progress: 'processing' }
    return { state: 'failed', error: await readError(res), status: res.status }
  }
  const status = (await res.json()) as { status: string }
  if (status.status === 'IN_QUEUE') return { state: 'running', progress: 'queued' }
  if (status.status !== 'COMPLETED') return { state: 'running', progress: 'processing' }

  const result = await fetch(responseUrl, { headers: headers(false) })
  if (!result.ok) return { state: 'failed', error: await readError(result), status: result.status }
  return { state: 'done', body: await result.json() }
}
