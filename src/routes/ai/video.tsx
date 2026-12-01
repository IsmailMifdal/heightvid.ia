import { createFileRoute } from '@tanstack/react-router'
import { Clapperboard, Film, Info, Sparkles, Upload, X } from 'lucide-react'
import { useState } from 'react'
import { Art } from '~/components/Art'
import { Composer } from '~/components/Composer'
import { JobFeed, OptionRow, PopoverChip, ReferencePicker, Segmented } from '~/components/studio'
import {
  CAMERA_PRESETS,
  VIDEO_DURATIONS,
  VIDEO_MODELS,
  VIDEO_RESOLUTIONS,
  videoCost,
  type CameraPreset,
  type Ratio,
  type VideoDuration,
  type VideoResolution,
} from '~/lib/catalog'
import { useCredits } from '~/lib/credits'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/ai/video')({
  head: () => ({ meta: [{ title: 'Créer une vidéo · Prismora' }] }),
  component: VideoPage,
})

const VIDEO_RATIOS = ['16:9', '9:16', '1:1'] as const satisfies readonly Ratio[]
const MODES = ['Référence', 'Prolonger'] as const

const STEPS = [
  ['Décrivez', 'Le sujet, l’action, l’ambiance. Ajoutez une image de départ pour fixer le cadre.'],
  ['Cadrez', 'Choisissez un mouvement de caméra, un format et une durée.'],
  ['Générez', 'Le coût s’affiche sur le bouton avant l’envoi. Les vidéos arrivent dans l’historique.'],
] as const

function VideoPage() {
  const { spend } = useCredits()
  const { jobs, submit, remove, clear } = useJobs('video')

  const [tab, setTab] = useState<'create' | 'edit'>('create')
  const [promo, setPromo] = useState(true)
  const [showHelp, setShowHelp] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [modelId, setModelId] = useState(VIDEO_MODELS[0].id)
  const [mode, setMode] = useState<(typeof MODES)[number]>('Référence')
  const [ratio, setRatio] = useState<(typeof VIDEO_RATIOS)[number]>('16:9')
  const [duration, setDuration] = useState<VideoDuration>(5)
  const [resolution, setResolution] = useState<VideoResolution>('1080p')
  const [camera, setCamera] = useState<CameraPreset>('Travelling avant')
  const [error, setError] = useState<'empty' | 'credits' | null>(null)

  const model = VIDEO_MODELS.find((m) => m.id === modelId) ?? VIDEO_MODELS[0]
  const cost = videoCost(modelId, duration, resolution)

  const generate = () => {
    if (!prompt.trim()) return setError('empty')
    if (!spend(cost)) return setError('credits')
    setError(null)
    submit({ prompt: prompt.trim(), modelName: model.name, ratio, count: 1, cost, tags: [`${duration} s`, resolution, camera, mode] })
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-6xl flex-col px-4">
      <div className="flex flex-wrap items-center gap-3 pt-6">
        <div role="tablist" aria-label="Mode" className="flex rounded-xl border border-white/8 bg-white/4 p-0.5">
          {(
            [
              ['create', 'Créer une vidéo', Film],
              ['edit', 'Éditer une vidéo', Clapperboard],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 rounded-[10px] px-3 py-1.5 text-sm ${tab === id ? 'bg-white/12' : 'text-muted hover:text-fg'}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp} className="ml-auto flex items-center gap-1.5 text-sm text-muted hover:text-fg">
          <Info className="h-4 w-4" aria-hidden="true" />
          Comment ça marche
        </button>
      </div>

      {showHelp && (
        <ol className="mt-4 grid gap-3 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="rounded-2xl border border-white/8 bg-ink-900 p-4">
              <span className="font-display text-sm text-accent">0{i + 1}</span>
              <h2 className="mt-1 font-medium">{title}</h2>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      )}

      {promo && (
        <div className="relative mt-4 flex items-center gap-4 overflow-hidden rounded-2xl border border-accent/25 bg-gradient-to-r from-accent/15 via-violet/10 to-transparent p-4 pr-12">
          <Sparkles className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
          <p className="text-sm">
            <strong className="font-semibold">Drift 2 à -50 % ce week-end.</strong> <span className="text-muted">Offre fictive, affichée pour reproduire la bannière promotionnelle.</span>
          </p>
          <button type="button" onClick={() => setPromo(false)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-fg" aria-label="Fermer la promotion">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {tab === 'edit' ? (
        <div className="flex flex-1 items-center justify-center py-16">
          <div className="w-full max-w-lg rounded-3xl border border-dashed border-white/15 p-10 text-center">
            <Upload className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
            <h1 className="mt-4 font-display text-2xl font-semibold">Déposez une vidéo à éditer</h1>
            <p className="mt-2 text-sm text-muted">Remplacement d’objet, changement de style, prolongation. Ce mode n’est pas simulé dans la maquette.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 py-8">
            {jobs.length === 0 ? (
              <div className="mx-auto max-w-3xl pt-4 text-center">
                <div className="mx-auto mb-8 hidden aspect-video w-full max-w-xl overflow-hidden rounded-2xl border border-white/8 sm:block">
                  <Art seed={`video-hero-${camera}`} animated className="h-full w-full" />
                </div>
                <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
                  Donnez vie à vos idées avec <span className="text-accent">{model.name}</span>
                </h1>
                <p className="mt-3 text-muted">Ajoutez une image, de la vidéo ou de l’audio en référence, choisissez un mouvement de caméra, puis générez.</p>
              </div>
            ) : (
              <JobFeed jobs={jobs} onReuse={(j) => setPrompt(j.prompt)} onRemove={remove} onClear={clear} />
            )}
          </div>

          <div className="sticky bottom-0 pb-4 pt-2">
            <Composer
              prompt={prompt}
              onPromptChange={(v) => {
                setPrompt(v)
                if (error === 'empty') setError(null)
              }}
              placeholder="Décrivez la scène et l’action…"
              leading={<ReferencePicker accept="image/*,video/*,audio/*" label="Ajouter une référence image, vidéo ou audio" />}
              cost={cost}
              error={error}
              onSubmit={generate}
              settings={
                <>
                  <PopoverChip label="Modèle" value={model.name} icon={<Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />}>
                    {(close) =>
                      VIDEO_MODELS.map((m) => (
                        <OptionRow
                          key={m.id}
                          selected={m.id === modelId}
                          onSelect={() => {
                            setModelId(m.id)
                            close()
                          }}
                          title={
                            <>
                              {m.name}
                              {m.isNew && <span className="ml-2 rounded bg-accent/15 px-1 text-[10px] uppercase text-accent">Nouveau</span>}
                            </>
                          }
                          subtitle={m.tagline}
                          aside={<span className="text-xs tabular-nums text-muted">{m.costPerSecond} ✦/s</span>}
                        />
                      ))
                    }
                  </PopoverChip>
                  <Segmented label="Mode" options={MODES} value={mode} onChange={setMode} />
                  <PopoverChip label="Mouvement de caméra" value={camera} panelClassName="w-80">
                    {(close) => (
                      <div className="grid grid-cols-2 gap-1.5">
                        {CAMERA_PRESETS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            aria-pressed={c === camera}
                            onClick={() => {
                              setCamera(c)
                              close()
                            }}
                            className={`overflow-hidden rounded-xl border text-left text-xs ${c === camera ? 'border-accent' : 'border-white/8 hover:border-white/25'}`}
                          >
                            <Art seed={`cam-${c}`} animated className="aspect-video w-full" />
                            <span className="block px-2 py-1.5">{c}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </PopoverChip>
                  <Segmented label="Format" options={VIDEO_RATIOS} value={ratio} onChange={setRatio} />
                  <Segmented label="Durée" options={VIDEO_DURATIONS} value={duration} onChange={setDuration} format={(d) => `${d} s`} />
                  <Segmented label="Résolution" options={VIDEO_RESOLUTIONS.map((r) => r.id)} value={resolution} onChange={setResolution} />
                </>
              }
            />
          </div>
        </>
      )}
    </div>
  )
}
