// All model names, prices and studios here are fictional placeholders for the mock-up.

export type Ratio = '1:1' | '3:4' | '4:3' | '16:9' | '9:16'

export const RATIOS: Ratio[] = ['1:1', '3:4', '4:3', '16:9', '9:16']

export function ratioToCss(ratio: Ratio): string {
  return ratio.replace(':', ' / ')
}

export interface ImageModel {
  id: string
  name: string
  tagline: string
  /** Credits for one 1K image. */
  baseCost: number
  isNew?: boolean
}

export const IMAGE_MODELS: ImageModel[] = [
  { id: 'prism-cinema', name: 'Prism Cinema', tagline: 'Rendu cinéma, lumière naturelle', baseCost: 2, isNew: true },
  { id: 'lumen-pro', name: 'Lumen Pro', tagline: 'Détails fins et texte lisible', baseCost: 3 },
  { id: 'draft-flash', name: 'Draft Flash', tagline: 'Brouillons rapides et économiques', baseCost: 1 },
  { id: 'atelier-ink', name: 'Atelier Ink', tagline: 'Illustration, manga et encre', baseCost: 2 },
]

export const IMAGE_RESOLUTIONS = [
  { id: '1K', multiplier: 1 },
  { id: '2K', multiplier: 2 },
  { id: '4K', multiplier: 4 },
] as const
export type ImageResolution = (typeof IMAGE_RESOLUTIONS)[number]['id']

export function imageCost(modelId: string, resolution: ImageResolution, count: number): number {
  const model = IMAGE_MODELS.find((m) => m.id === modelId) ?? IMAGE_MODELS[0]
  const mult = IMAGE_RESOLUTIONS.find((r) => r.id === resolution)?.multiplier ?? 1
  return model.baseCost * mult * count
}

export interface VideoModel {
  id: string
  name: string
  tagline: string
  /** Credits per second at 720p. */
  costPerSecond: number
  isNew?: boolean
}

export const VIDEO_MODELS: VideoModel[] = [
  { id: 'drift-2', name: 'Drift 2', tagline: 'Mouvements de caméra maîtrisés', costPerSecond: 8, isNew: true },
  { id: 'ember-motion', name: 'Ember Motion', tagline: 'Personnages expressifs, son natif', costPerSecond: 12 },
  { id: 'pulse-lite', name: 'Pulse Lite', tagline: 'Rapide, idéal pour les tests', costPerSecond: 4 },
]

export const VIDEO_DURATIONS = [5, 10] as const
export type VideoDuration = (typeof VIDEO_DURATIONS)[number]

export const VIDEO_RESOLUTIONS = [
  { id: '720p', multiplier: 1 },
  { id: '1080p', multiplier: 1.5 },
] as const
export type VideoResolution = (typeof VIDEO_RESOLUTIONS)[number]['id']

export function videoCost(modelId: string, duration: VideoDuration, resolution: VideoResolution): number {
  const model = VIDEO_MODELS.find((m) => m.id === modelId) ?? VIDEO_MODELS[0]
  const mult = VIDEO_RESOLUTIONS.find((r) => r.id === resolution)?.multiplier ?? 1
  return Math.round(model.costPerSecond * duration * mult)
}

export const CAMERA_PRESETS = [
  'Statique',
  'Travelling avant',
  'Orbite 360°',
  'Grue montante',
  'Zoom dramatique',
  'Caméra épaule',
  'Plongée drone',
  'Dolly zoom',
] as const
export type CameraPreset = (typeof CAMERA_PRESETS)[number]

export const STUDIOS = [
  { slug: 'pub', name: 'Studio Pub', desc: 'Déclinez une campagne en formats sociaux à partir d’une fiche produit.', seed: 'studio-pub' },
  { slug: 'shorts', name: 'Studio Shorts', desc: 'Du script au montage vertical, sous-titres et musique inclus.', seed: 'studio-shorts' },
  { slug: 'immobilier', name: 'Studio Immobilier', desc: 'Visites animées et home staging à partir de simples photos.', seed: 'studio-immo' },
  { slug: 'influence', name: 'Studio Avatar', desc: 'Créez un personnage récurrent et cohérent d’une vidéo à l’autre.', seed: 'studio-avatar' },
  { slug: 'manga', name: 'Studio Manga', desc: 'Planches, cases et bulles générées dans un style constant.', seed: 'studio-manga' },
  { slug: 'moodboard', name: 'Moodboard', desc: 'Rassemblez des références et dérivez-en une direction artistique.', seed: 'studio-mood' },
  { slug: 'serie', name: 'Studio Série', desc: 'Micro-fictions épisodiques avec continuité des décors.', seed: 'studio-serie' },
  { slug: 'usine', name: 'Usine à contenus', desc: 'Planifiez et produisez des dizaines de visuels en lot.', seed: 'studio-usine' },
] as const
