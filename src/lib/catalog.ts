// Shared by client (UI, displayed prices) and server (authoritative pricing).
// Endpoints are fal.ai model ids; change them here if fal renames a model.

export type Ratio = '1:1' | '3:4' | '4:3' | '16:9' | '9:16'
export const RATIOS: Ratio[] = ['1:1', '3:4', '4:3', '16:9', '9:16']
export const ratioToCss = (ratio: string) => ratio.replace(':', ' / ')

export type JobKind = 'image' | 'video' | 'audio'

/* ---------------- Image generation ---------------- */
// Endpoint ids and input fields checked against the typed endpoint map of @fal-ai/client 1.11 (Nov 2026).

export type ImageResolution = '1K' | '2K' | '4K'

export interface ImageModel {
  id: string
  name: string
  tagline: string
  endpoint: string
  /** Endpoint used when reference images are attached; null when the model can't take references. */
  editEndpoint: string | null
  costPerImage: number
  /** Nano Banana takes `aspect_ratio` + `resolution`; FLUX takes `image_size`. */
  family: 'gemini' | 'flux'
  maxImages: number
  resolutions: ImageResolution[]
  /** Price multiplier per resolution, matching fal's own surcharge for that model. */
  resolutionMultipliers: Partial<Record<ImageResolution, number>>
  isNew?: boolean
}

export const IMAGE_MODELS: ImageModel[] = [
  { id: 'nano-banana-2', name: 'Nano Banana 2', tagline: 'Google · polyvalent, texte lisible', endpoint: 'fal-ai/nano-banana-2', editEndpoint: 'fal-ai/nano-banana-2/edit', costPerImage: 7, family: 'gemini', maxImages: 4, resolutions: ['1K', '2K', '4K'], resolutionMultipliers: { '1K': 1, '2K': 1.5, '4K': 2 }, isNew: true },
  { id: 'nano-banana-pro', name: 'Nano Banana Pro', tagline: 'Google · qualité maximale', endpoint: 'fal-ai/nano-banana-pro', editEndpoint: 'fal-ai/nano-banana-pro/edit', costPerImage: 13, family: 'gemini', maxImages: 4, resolutions: ['1K', '2K', '4K'], resolutionMultipliers: { '1K': 1, '2K': 1, '4K': 2 } },
  { id: 'flux-2-pro', name: 'FLUX.2 [pro]', tagline: 'Black Forest Labs · photoréalisme', endpoint: 'fal-ai/flux-2-pro', editEndpoint: 'fal-ai/flux-2-pro/edit', costPerImage: 4, family: 'flux', maxImages: 1, resolutions: ['1K'], resolutionMultipliers: { '1K': 1 } },
  { id: 'z-image-turbo', name: 'Z-Image Turbo', tagline: 'Modèle ouvert · rapide et très économique', endpoint: 'fal-ai/z-image/turbo', editEndpoint: null, costPerImage: 1, family: 'flux', maxImages: 4, resolutions: ['1K'], resolutionMultipliers: { '1K': 1 }, isNew: true },
  { id: 'flux-schnell', name: 'FLUX.1 [schnell]', tagline: 'Brouillons rapides et économiques', endpoint: 'fal-ai/flux/schnell', editEndpoint: null, costPerImage: 1, family: 'flux', maxImages: 4, resolutions: ['1K'], resolutionMultipliers: { '1K': 1 } },
]

export const IMAGE_SIZE_BY_RATIO: Record<Ratio, string> = {
  '1:1': 'square_hd',
  '3:4': 'portrait_4_3',
  '4:3': 'landscape_4_3',
  '16:9': 'landscape_16_9',
  '9:16': 'portrait_16_9',
}

/** Default editing model (edit page and character page). */
export const IMAGE_EDIT = { endpoint: 'fal-ai/nano-banana-2/edit', name: 'Nano Banana 2 Edit', costPerImage: 7 }

/* ---------------- Image tools ---------------- */

export const IMAGE_TOOLS = {
  /** Billed on image megapixels (fal charges per MP). */
  inpaint: { endpoint: 'fal-ai/flux-pro/v1/fill', name: 'FLUX.1 Fill [pro]', creditsPerMegapixel: 4.3, minCost: 5 },
  /** Billed on image megapixels (fal charges 0.10 USD per MP). */
  relight: { endpoint: 'fal-ai/iclight-v2', name: 'IC-Light v2', creditsPerMegapixel: 9, minCost: 9 },
  removeBg: { endpoint: 'fal-ai/birefnet/v2', name: 'BiRefNet v2', cost: 1 },
} as const

/** Upscale engines, billed on output megapixels (fal charges per output MP). */
export const UPSCALERS = [
  { id: 'clarity', name: 'Clarity Upscaler', tagline: 'Recrée des détails, accepte une indication', endpoint: 'fal-ai/clarity-upscaler', creditsPerMegapixel: 2.6, minCost: 2, usesPrompt: true },
  { id: 'seedvr2', name: 'SeedVR2', tagline: 'Modèle ouvert · fidèle et très économique', endpoint: 'fal-ai/seedvr/upscale/image', creditsPerMegapixel: 0.1, minCost: 1, usesPrompt: false },
] as const
export type UpscalerId = (typeof UPSCALERS)[number]['id']

/* ---------------- Video ---------------- */

export interface VideoModel {
  id: string
  name: string
  tagline: string
  textEndpoint: string
  imageEndpoint: string
  durations: number[]
  /** Ratios the text-to-video endpoint accepts; image-to-video follows the start image. */
  ratios: Ratio[]
  resolutions: string[]
  /** Credits per second of output at the first resolution. */
  costPerSecond: number
  /** Extra multiplier per resolution (index aligned with `resolutions`). */
  resolutionMultipliers: number[]
  isNew?: boolean
}

export const VIDEO_MODELS: VideoModel[] = [
  {
    id: 'seedance-1-5-pro',
    name: 'Seedance 1.5 Pro',
    tagline: 'ByteDance · son natif, jusqu’en 1080p',
    textEndpoint: 'fal-ai/bytedance/seedance/v1.5/pro/text-to-video',
    imageEndpoint: 'fal-ai/bytedance/seedance/v1.5/pro/image-to-video',
    durations: [5, 8, 10],
    ratios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    resolutions: ['720p', '1080p'],
    costPerSecond: 6,
    resolutionMultipliers: [1, 2],
    isNew: true,
  },
  {
    id: 'kling-2-5-turbo',
    name: 'Kling 2.5 Turbo Pro',
    tagline: 'Kuaishou · mouvements fluides',
    textEndpoint: 'fal-ai/kling-video/v2.5-turbo/pro/text-to-video',
    imageEndpoint: 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video',
    durations: [5, 10],
    ratios: ['16:9', '9:16', '1:1'],
    resolutions: ['1080p'],
    costPerSecond: 8,
    resolutionMultipliers: [1],
  },
  {
    id: 'hailuo-02',
    name: 'Hailuo 02',
    tagline: 'MiniMax · physique réaliste, 768p',
    textEndpoint: 'fal-ai/minimax/hailuo-02/standard/text-to-video',
    imageEndpoint: 'fal-ai/minimax/hailuo-02/standard/image-to-video',
    durations: [6, 10],
    ratios: ['16:9'],
    resolutions: ['768p'],
    costPerSecond: 5,
    resolutionMultipliers: [1],
  },
  {
    // fal bills this one per clip (0.10 USD in 720p, 0.05 in 480p); clips are about 5 s, with no duration setting.
    id: 'wan-2-2-turbo',
    name: 'Wan 2.2 Turbo',
    tagline: 'Modèle ouvert · le plus économique, sans son',
    textEndpoint: 'fal-ai/wan/v2.2-a14b/text-to-video/turbo',
    imageEndpoint: 'fal-ai/wan/v2.2-a14b/image-to-video/turbo',
    durations: [5],
    ratios: ['16:9', '9:16', '1:1'],
    resolutions: ['720p', '480p'],
    costPerSecond: 2,
    resolutionMultipliers: [1, 0.5],
    isNew: true,
  },
]

export const CAMERA_PRESETS: { label: string; prompt: string }[] = [
  { label: 'Libre', prompt: '' },
  { label: 'Statique', prompt: 'static locked-off camera' },
  { label: 'Travelling avant', prompt: 'slow dolly-in camera movement' },
  { label: 'Orbite 360°', prompt: 'camera orbits 360 degrees around the subject' },
  { label: 'Grue montante', prompt: 'crane shot rising upward' },
  { label: 'Zoom dramatique', prompt: 'dramatic fast zoom in' },
  { label: 'Caméra épaule', prompt: 'handheld camera, subtle shake' },
  { label: 'Plongée drone', prompt: 'aerial drone shot descending' },
]

export const REFRAME = {
  endpoint: 'fal-ai/ltx-2.3/reframe',
  name: 'LTX 2.3 Reframe',
  /** fal bills per second of the input video, by output resolution. */
  creditsPerSecond: { '720p': 9, '1080p': 18 } as Record<'720p' | '1080p', number>,
  resolutions: ['720p', '1080p'] as const,
  maxSeconds: 30,
  ratios: ['9:16', '16:9', '1:1', '4:5', '5:4'] as const,
}

/* ---------------- Audio ---------------- */

export interface TtsEngine {
  id: string
  name: string
  tagline: string
  endpoint: string
  /** Sent to fal as `voice`: a speaker name for ElevenLabs, a language for Chatterbox. */
  voices: { id: string; label: string }[]
  voiceLabel: string
  maxChars: number
  charsPerCredit: number
  minCost: number
}

export const TTS_ENGINES: TtsEngine[] = [
  {
    id: 'elevenlabs',
    name: 'ElevenLabs Multilingual v2',
    tagline: '10 voix, textes longs',
    endpoint: 'fal-ai/elevenlabs/tts/multilingual-v2',
    voices: ['Rachel', 'Aria', 'Sarah', 'Laura', 'Charlotte', 'Roger', 'George', 'Charlie', 'Brian', 'Daniel'].map((v) => ({ id: v, label: v })),
    voiceLabel: 'Voix',
    maxChars: 2000,
    charsPerCredit: 100,
    minCost: 2,
  },
  {
    id: 'chatterbox',
    name: 'Chatterbox Multilingual',
    tagline: 'Modèle ouvert · économique, textes courts',
    endpoint: 'fal-ai/chatterbox/text-to-speech/multilingual',
    voices: [
      { id: 'french', label: 'Français' },
      { id: 'english', label: 'Anglais' },
      { id: 'spanish', label: 'Espagnol' },
      { id: 'german', label: 'Allemand' },
      { id: 'italian', label: 'Italien' },
      { id: 'portuguese', label: 'Portugais' },
      { id: 'dutch', label: 'Néerlandais' },
      { id: 'arabic', label: 'Arabe' },
    ],
    voiceLabel: 'Langue',
    maxChars: 300, // hard limit of the fal endpoint
    charsPerCredit: 300,
    minCost: 1,
  },
]
const ttsEngine = (id: string) => TTS_ENGINES.find((e) => e.id === id) ?? TTS_ENGINES[0]

export function ttsCost(text: string, engineId: string): number {
  const engine = ttsEngine(engineId)
  return Math.max(engine.minCost, Math.ceil(text.trim().length / engine.charsPerCredit))
}

export const MUSIC_SECONDS = 30
export const MUSIC_ENGINES = [
  { id: 'lyria2', name: 'Lyria 2 (Google)', tagline: 'Qualité studio', endpoint: 'fal-ai/lyria2', cost: 9, maxChars: 1000 },
  // fal also lists a per-character rate for ACE-Step, hence the short prompt limit.
  { id: 'ace-step', name: 'ACE-Step', tagline: 'Modèle ouvert · économique', endpoint: 'fal-ai/ace-step/prompt-to-audio', cost: 3, maxChars: 300 },
] as const
const musicEngine = (id: string) => MUSIC_ENGINES.find((e) => e.id === id) ?? MUSIC_ENGINES[0]

export const SFX = { endpoint: 'fal-ai/elevenlabs/sound-effects/v2', name: 'ElevenLabs SFX v2', secondsPerCredit: 5, minCost: 2, minSeconds: 1, maxSeconds: 22 }
export const sfxCost = (seconds: number) => Math.max(SFX.minCost, Math.ceil(seconds / SFX.secondsPerCredit))

/** Credits for upscaling a width×height image by `factor` (output megapixels × rate). */
export function upscaleCost(width: number, height: number, factor: 2 | 4, engineId: UpscalerId): number {
  const engine = UPSCALERS.find((e) => e.id === engineId) ?? UPSCALERS[0]
  const outputMegapixels = (width * factor * height * factor) / 1_000_000
  return Math.max(engine.minCost, Math.ceil(outputMegapixels * engine.creditsPerMegapixel))
}

/** Credits for relighting a width×height image (image megapixels × rate). */
export function relightCost(width: number, height: number): number {
  return Math.max(IMAGE_TOOLS.relight.minCost, Math.ceil(((width * height) / 1_000_000) * IMAGE_TOOLS.relight.creditsPerMegapixel))
}

/** Credits for inpainting a width×height image (image megapixels × rate). */
export function inpaintCost(width: number, height: number): number {
  return Math.max(IMAGE_TOOLS.inpaint.minCost, Math.ceil(((width * height) / 1_000_000) * IMAGE_TOOLS.inpaint.creditsPerMegapixel))
}

/** Credits for reframing a video of `seconds` (billed per started second). */
export function reframeCost(seconds: number, resolution: (typeof REFRAME.resolutions)[number]): number {
  return Math.max(1, Math.ceil(seconds)) * REFRAME.creditsPerSecond[resolution]
}

/* ---------------- Studio Shorts ---------------- */

export interface ShortScene {
  /** What the narrator says during the scene. */
  voice: string
  /** Prompt of the scene's picture. */
  image: string
  /** How the picture moves. */
  motion: string
}

export interface ShortInput {
  tool: 'short'
  scenes: ShortScene[]
  /** Look shared by every picture. */
  style: string
  imageEngine: string
  videoEngine: string
  voiceEngine: string
  /** Speaker name (ElevenLabs); Chatterbox always reads in French here. */
  voice: string
  musicEngine: string
  music: string
  subtitles: boolean
}

export const SHORT = {
  ratio: '9:16',
  minScenes: 2,
  maxScenes: 6,
  /** Length of one animated clip, in seconds. */
  clipSeconds: 5,
  /** About 5 s of French speech, i.e. one clip. */
  maxVoiceChars: 80,
  maxImageChars: 600,
  maxMotionChars: 200,
  maxStyleChars: 200,
  maxMusicChars: 300,
  maxIdeaChars: 600,
  /** Price of writing the script from an idea. */
  scriptCost: 1,
  imageEngines: [
    { id: 'z-image-turbo', name: 'Z-Image Turbo', tagline: 'Économique', cost: 1 },
    { id: 'nano-banana-2', name: 'Nano Banana 2', tagline: 'Plus fidèle au texte', cost: 7 },
  ],
  videoEngines: [
    { id: 'wan-2-2-turbo', name: 'Wan 2.2 Turbo', tagline: 'Économique', cost: 10 },
    // Without its native sound, fal bills Seedance about half price.
    { id: 'seedance-1-5-pro', name: 'Seedance 1.5 Pro', tagline: 'Mouvements plus réalistes', cost: 15 },
  ],
  musicEngines: [
    { id: 'ace-step', name: 'ACE-Step', tagline: 'Économique', cost: 3 },
    { id: 'lyria2', name: 'Lyria 2 (Google)', tagline: 'Qualité studio', cost: 9 },
    { id: 'none', name: 'Sans musique', tagline: 'Voix seule', cost: 0 },
  ],
} as const

export interface ShortCost {
  images: number
  videos: number
  voices: number
  music: number
  /** Editing and burned-in subtitles. */
  montage: number
}

export function shortCost(input: Pick<ShortInput, 'scenes' | 'imageEngine' | 'videoEngine' | 'voiceEngine' | 'musicEngine'>): ShortCost {
  const n = input.scenes.length
  const price = (list: readonly { id: string; cost: number }[], id: string) => (list.find((e) => e.id === id) ?? list[0]).cost
  return {
    images: n * price(SHORT.imageEngines, input.imageEngine),
    videos: n * price(SHORT.videoEngines, input.videoEngine),
    voices: input.scenes.reduce((sum, s) => sum + ttsCost(s.voice, input.voiceEngine), 0),
    music: price(SHORT.musicEngines, input.musicEngine),
    montage: Math.ceil((n * SHORT.clipSeconds) / 15),
  }
}

/** Rough reading time of a line in French, in seconds (about 15 characters per second). */
export const speechSeconds = (text: string) => text.trim().length / 15
/** Estimated length of the finished short, for display only: the edit uses the real voice durations. */
export const shortSeconds = (scenes: ShortScene[]) => Math.round(scenes.reduce((sum, s) => sum + Math.max(2.5, speechSeconds(s.voice) + 0.35), 0))

/* ---------------- Requests and pricing ---------------- */

/** Everything a generation request can carry. Validated on the server. */
export type GenerationInput =
  | { tool: 'image'; prompt: string; modelId: string; ratio: Ratio; resolution: ImageResolution; count: number; references: string[] }
  | { tool: 'edit'; prompt: string; ratio: Ratio; count: number; references: string[] }
  /** width/height: measured on the server from the file, never trusted from the client. */
  | { tool: 'inpaint'; prompt: string; image: string; mask: string; width: number; height: number }
  /** width/height: measured on the server from the file, never trusted from the client. */
  | { tool: 'upscale'; engine: UpscalerId; image: string; factor: 2 | 4; prompt: string; width: number; height: number }
  /** width/height: measured on the server from the file, never trusted from the client. */
  | { tool: 'relight'; image: string; prompt: string; width: number; height: number }
  | { tool: 'remove-bg'; image: string }
  | { tool: 'video'; prompt: string; modelId: string; ratio: Ratio; duration: number; resolution: string; camera: string; image: string | null }
  /** duration (seconds): measured on the server from the file, never trusted from the client. */
  | { tool: 'reframe'; video: string; ratio: (typeof REFRAME.ratios)[number]; resolution: (typeof REFRAME.resolutions)[number]; duration: number }
  | { tool: 'tts'; engine: string; text: string; voice: string }
  | { tool: 'music'; engine: string; prompt: string }
  | { tool: 'sfx'; prompt: string; duration: number }
  | ShortInput

export type ToolId = GenerationInput['tool']

export const TOOL_KIND: Record<ToolId, JobKind> = {
  image: 'image',
  edit: 'image',
  inpaint: 'image',
  upscale: 'image',
  relight: 'image',
  'remove-bg': 'image',
  video: 'video',
  reframe: 'video',
  tts: 'audio',
  music: 'audio',
  sfx: 'audio',
  short: 'video',
}

export function quote(input: GenerationInput): number {
  switch (input.tool) {
    case 'image': {
      const model = IMAGE_MODELS.find((m) => m.id === input.modelId) ?? IMAGE_MODELS[0]
      return Math.ceil(model.costPerImage * (model.resolutionMultipliers[input.resolution] ?? 1)) * input.count
    }
    case 'edit':
      return IMAGE_EDIT.costPerImage * input.count
    case 'inpaint':
      return inpaintCost(input.width, input.height)
    case 'upscale':
      return upscaleCost(input.width, input.height, input.factor, input.engine)
    case 'relight':
      return relightCost(input.width, input.height)
    case 'remove-bg':
      return IMAGE_TOOLS.removeBg.cost
    case 'video': {
      const model = VIDEO_MODELS.find((m) => m.id === input.modelId) ?? VIDEO_MODELS[0]
      const mult = model.resolutionMultipliers[Math.max(0, model.resolutions.indexOf(input.resolution))] ?? 1
      return Math.ceil(model.costPerSecond * input.duration * mult)
    }
    case 'reframe':
      return reframeCost(input.duration, input.resolution)
    case 'tts':
      return ttsCost(input.text, input.engine)
    case 'music':
      return musicEngine(input.engine).cost
    case 'sfx':
      return sfxCost(input.duration)
    case 'short':
      return Object.values(shortCost(input)).reduce((a, b) => a + b, 0)
  }
}

/* ---------------- Plans and credit packs ---------------- */

export const SIGNUP_CREDITS = 30

export const CREDIT_PACKS = [
  { id: 'pack-200', credits: 200, priceCents: 500 },
  { id: 'pack-1000', credits: 1000, priceCents: 2000 },
  { id: 'pack-3000', credits: 3000, priceCents: 5000 },
] as const

export const PLANS = [
  { id: 'creator', name: 'Créateur', monthlyCents: 1900, credits: 1000, features: ['Tous les modèles image, vidéo et audio', 'Outils : upscale, relight, inpaint, détourage', 'Crédits renouvelés chaque mois'] },
  { id: 'studio', name: 'Studio', monthlyCents: 5900, credits: 3500, features: ['Tout Créateur', 'Plus de crédits par euro', 'Support par e-mail'] },
] as const

export type PlanId = (typeof PLANS)[number]['id']
export const YEARLY_DISCOUNT = 0.15

export const formatEuros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0 })

/* ---------------- Studios (content for the studios page) ---------------- */

export const STUDIOS: { slug: string; name: string; desc: string; seed: string; href?: string }[] = [
  { slug: 'shorts', name: 'Studio Shorts', desc: 'D’une idée au short vertical fini : script, images, voix, musique et sous-titres.', seed: 'studio-shorts', href: '/studios/shorts' },
  { slug: 'pub', name: 'Studio Pub', desc: 'Déclinez une campagne en formats sociaux à partir d’une fiche produit.', seed: 'studio-pub' },
  { slug: 'immobilier', name: 'Studio Immobilier', desc: 'Visites animées et home staging à partir de simples photos.', seed: 'studio-immo' },
  { slug: 'influence', name: 'Studio Avatar', desc: 'Créez un personnage récurrent et cohérent d’une vidéo à l’autre.', seed: 'studio-avatar' },
  { slug: 'manga', name: 'Studio Manga', desc: 'Planches, cases et bulles générées dans un style constant.', seed: 'studio-manga' },
  { slug: 'moodboard', name: 'Moodboard', desc: 'Rassemblez des références et dérivez-en une direction artistique.', seed: 'studio-mood' },
  { slug: 'serie', name: 'Studio Série', desc: 'Micro-fictions épisodiques avec continuité des décors.', seed: 'studio-serie' },
  { slug: 'usine', name: 'Usine à contenus', desc: 'Planifiez et produisez des dizaines de visuels en lot.', seed: 'studio-usine' },
]
