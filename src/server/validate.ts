import {
  CAMERA_PRESETS,
  IMAGE_MODELS,
  MUSIC_ENGINES,
  RATIOS,
  REFRAME,
  SFX,
  TTS_ENGINES,
  UPSCALERS,
  VIDEO_MODELS,
  type GenerationInput,
  type ImageResolution,
  type Ratio,
} from '~/lib/catalog'

import { ValidationError } from './validate-error'
import { measureImage, measureVideoSeconds } from './media'

export { ValidationError }

const MAX_DATA_URI = 6_000_000 // ~4.4 MB file once base64-decoded

function str(v: unknown, field: string, { min = 0, max = 4000 } = {}): string {
  if (typeof v !== 'string') throw new ValidationError(`Champ « ${field} » manquant.`)
  const s = v.trim()
  if (s.length < min) throw new ValidationError(min <= 1 ? `Le champ « ${field} » est vide.` : `« ${field} » : ${min} caractères minimum.`)
  if (s.length > max) throw new ValidationError(`« ${field} » : ${max} caractères maximum.`)
  return s
}

function media(v: unknown, field: string, kinds: string[]): string {
  if (typeof v !== 'string' || v.length === 0) throw new ValidationError(`Ajoutez un fichier (${field}).`)
  if (v.startsWith('https://')) return v
  const m = /^data:([\w.+-]+)\//.exec(v)
  if (!m || !kinds.includes(m[1])) throw new ValidationError(`Format de fichier non pris en charge (${field}).`)
  if (v.length > MAX_DATA_URI) throw new ValidationError(`Fichier trop lourd (${field}) : 4 Mo maximum.`)
  return v
}

function oneOf<T extends string | number>(v: unknown, allowed: readonly T[], field: string): T {
  if (!allowed.includes(v as T)) throw new ValidationError(`Valeur invalide pour « ${field} ».`)
  return v as T
}

function int(v: unknown, min: number, max: number, field: string): number {
  const n = Number(v)
  if (!Number.isInteger(n) || n < min || n > max) throw new ValidationError(`« ${field} » doit être entre ${min} et ${max}.`)
  return n
}

export function validateGeneration(raw: unknown): GenerationInput {
  if (!raw || typeof raw !== 'object') throw new ValidationError('Requête invalide.')
  const r = raw as Record<string, unknown>
  switch (r.tool) {
    case 'image': {
      const model = IMAGE_MODELS.find((m) => m.id === r.modelId)
      if (!model) throw new ValidationError('Modèle inconnu.')
      const references = Array.isArray(r.references) ? r.references.slice(0, 4).map((x) => media(x, 'référence', ['image'])) : []
      return {
        tool: 'image',
        prompt: str(r.prompt, 'prompt', { min: 1 }),
        modelId: model.id,
        ratio: oneOf(r.ratio, RATIOS, 'format'),
        resolution: oneOf(r.resolution, model.resolutions, 'résolution') as ImageResolution,
        count: int(r.count, 1, model.maxImages, 'nombre d’images'),
        references: model.editEndpoint ? references : [],
      }
    }
    case 'edit': {
      const references = Array.isArray(r.references) ? r.references.slice(0, 4).map((x) => media(x, 'image', ['image'])) : []
      if (references.length === 0) throw new ValidationError('Ajoutez au moins une image.')
      return { tool: 'edit', prompt: str(r.prompt, 'prompt', { min: 1 }), ratio: oneOf(r.ratio, RATIOS, 'format'), count: int(r.count, 1, 4, 'nombre d’images'), references }
    }
    case 'inpaint':
      return {
        tool: 'inpaint',
        prompt: str(r.prompt, 'prompt', { min: 1 }),
        image: media(r.image, 'image', ['image']),
        mask: media(r.mask, 'masque', ['image']),
        // Filled in by prepareGeneration from the file itself.
        width: 0,
        height: 0,
      }
    case 'upscale':
      return {
        tool: 'upscale',
        engine: oneOf(r.engine, UPSCALERS.map((e) => e.id), 'moteur'),
        image: media(r.image, 'image', ['image']),
        factor: oneOf(Number(r.factor), [2, 4] as const, 'facteur'),
        prompt: typeof r.prompt === 'string' ? r.prompt.trim().slice(0, 500) : '',
        // Filled in by prepareGeneration from the file itself.
        width: 0,
        height: 0,
      }
    case 'relight':
      return {
        tool: 'relight',
        image: media(r.image, 'image', ['image']),
        prompt: str(r.prompt, 'éclairage', { min: 1, max: 500 }),
        // Filled in by prepareGeneration from the file itself.
        width: 0,
        height: 0,
      }
    case 'remove-bg':
      return { tool: 'remove-bg', image: media(r.image, 'image', ['image']) }
    case 'video': {
      const model = VIDEO_MODELS.find((m) => m.id === r.modelId)
      if (!model) throw new ValidationError('Modèle inconnu.')
      return {
        tool: 'video',
        prompt: str(r.prompt, 'prompt', { min: 1, max: 2000 }),
        modelId: model.id,
        ratio: oneOf(r.ratio, model.ratios, 'format') as Ratio,
        duration: oneOf(Number(r.duration), model.durations, 'durée'),
        resolution: oneOf(r.resolution, model.resolutions, 'résolution'),
        camera: oneOf(r.camera, CAMERA_PRESETS.map((c) => c.label), 'caméra'),
        image: r.image ? media(r.image, 'image de départ', ['image']) : null,
      }
    }
    case 'reframe':
      return {
        tool: 'reframe',
        video: media(r.video, 'vidéo', ['video']),
        ratio: oneOf(r.ratio, REFRAME.ratios, 'format'),
        resolution: oneOf(r.resolution, REFRAME.resolutions, 'résolution'),
        duration: 0, // filled in by prepareGeneration from the file itself
      }
    case 'tts': {
      const engine = TTS_ENGINES.find((e) => e.id === r.engine)
      if (!engine) throw new ValidationError('Moteur de voix inconnu.')
      return { tool: 'tts', engine: engine.id, text: str(r.text, 'texte', { min: 1, max: engine.maxChars }), voice: oneOf(r.voice, engine.voices.map((v) => v.id), 'voix') }
    }
    case 'music': {
      const engine = MUSIC_ENGINES.find((e) => e.id === r.engine)
      if (!engine) throw new ValidationError('Moteur de musique inconnu.')
      return { tool: 'music', engine: engine.id, prompt: str(r.prompt, 'description', { min: 1, max: engine.maxChars }) }
    }
    case 'sfx':
      return { tool: 'sfx', prompt: str(r.prompt, 'description', { min: 1, max: 500 }), duration: int(r.duration, SFX.minSeconds, SFX.maxSeconds, 'durée') }
    default:
      throw new ValidationError('Outil inconnu.')
  }
}

/**
 * Validation plus the server-side measurements pricing depends on. Client-sent sizes and
 * durations are ignored: they are always re-read from the uploaded file.
 */
export async function prepareGeneration(raw: unknown): Promise<GenerationInput> {
  const input = validateGeneration(raw)
  if (input.tool === 'upscale' || input.tool === 'inpaint' || input.tool === 'relight') {
    const { width, height } = await measureImage(input.image)
    return { ...input, width, height }
  }
  if (input.tool === 'reframe') {
    const duration = await measureVideoSeconds(input.video)
    if (duration > REFRAME.maxSeconds) throw new ValidationError(`Vidéo trop longue : ${REFRAME.maxSeconds} s maximum (la vôtre dure ${Math.ceil(duration)} s).`)
    return { ...input, duration }
  }
  return input
}
