import { Link, createFileRoute } from '@tanstack/react-router'
import { Clapperboard, Film, Info, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Art } from '~/components/Art'
import { Composer, type ComposerError } from '~/components/Composer'
import { MediaPicker, OptionRow, PopoverChip, Segmented } from '~/components/studio'
import { Workspace } from '~/components/Workspace'
import { CAMERA_PRESETS, VIDEO_MODELS, quote, type Ratio } from '~/lib/catalog'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/ai/video/')({
  validateSearch: (search: Record<string, unknown>): { src?: string } => ({
    src: typeof search.src === 'string' && search.src.startsWith('https://') ? search.src : undefined,
  }),
  head: () => ({ meta: [{ title: 'Créer une vidéo · Prismora' }] }),
  component: VideoPage,
})

const STEPS = [
  ['Décrivez', 'Le sujet, l’action, l’ambiance. Ajoutez une image de départ pour fixer le cadre et le personnage.'],
  ['Cadrez', 'Choisissez un mouvement de caméra, un format et une durée. Avec une image de départ, le format suit l’image.'],
  ['Générez', 'Le coût s’affiche sur le bouton avant l’envoi. Comptez 1 à 5 minutes selon le modèle.'],
] as const

function VideoPage() {
  const search = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['video'])

  const [showHelp, setShowHelp] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [modelId, setModelId] = useState(VIDEO_MODELS[0].id)
  const [image, setImage] = useState<string | null>(search.src ?? null)
  const [ratio, setRatio] = useState<Ratio>('16:9')
  const [duration, setDuration] = useState(VIDEO_MODELS[0].durations[0])
  const [resolution, setResolution] = useState(VIDEO_MODELS[0].resolutions[0])
  const [camera, setCamera] = useState(CAMERA_PRESETS[0].label)
  const [error, setError] = useState<ComposerError | null>(null)

  useEffect(() => {
    if (search.src) setImage(search.src)
  }, [search.src])

  const model = VIDEO_MODELS.find((m) => m.id === modelId) ?? VIDEO_MODELS[0]
  useEffect(() => {
    if (!model.durations.includes(duration)) setDuration(model.durations[0])
    if (!model.resolutions.includes(resolution)) setResolution(model.resolutions[0])
    if (!model.ratios.includes(ratio)) setRatio(model.ratios[0])
  }, [model]) // eslint-disable-line react-hooks/exhaustive-deps

  const input = { tool: 'video' as const, prompt, modelId, ratio, duration, resolution, camera, image }
  const cost = quote(input)

  const run = async () => {
    if (!prompt.trim()) return setError({ message: 'Décrivez d’abord la scène et l’action.' })
    setError(null)
    const res = await submit(input)
    if (!res.ok) setError({ message: res.error, code: res.code })
  }

  return (
    <Workspace
      jobs={jobs}
      loading={loading}
      onReuse={(j) => setPrompt(j.prompt)}
      onRemove={remove}
      header={
        <>
          <div className="flex flex-wrap items-center gap-3 pt-6">
            <nav aria-label="Mode" className="flex rounded-xl border border-white/8 bg-white/4 p-0.5">
              <span className="flex items-center gap-2 rounded-[10px] bg-white/12 px-3 py-1.5 text-sm" aria-current="page">
                <Film className="h-4 w-4" aria-hidden="true" />
                Créer une vidéo
              </span>
              <Link to="/ai/video/reframe" className="flex items-center gap-2 rounded-[10px] px-3 py-1.5 text-sm text-muted hover:text-fg">
                <Clapperboard className="h-4 w-4" aria-hidden="true" />
                Recadrer une vidéo
              </Link>
            </nav>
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
        </>
      }
      empty={
        <div className="mx-auto max-w-3xl pt-4 text-center">
          <div className="mx-auto mb-8 hidden aspect-video w-full max-w-xl overflow-hidden rounded-2xl border border-white/8 sm:block">
            <Art seed={`video-hero-${camera}`} animated className="h-full w-full" />
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            Donnez vie à vos idées avec <span className="text-accent">{model.name}</span>
          </h1>
          <p className="mt-3 text-muted">Partez d’un texte, ou d’une image pour garder le cadre et le personnage. Choisissez un mouvement de caméra, puis générez.</p>
        </div>
      }
      composer={
        <Composer
          prompt={prompt}
          onPromptChange={(v) => {
            setPrompt(v)
            if (error && !error.code) setError(null)
          }}
          placeholder={image ? 'Décrivez le mouvement et l’action à partir de l’image…' : 'Décrivez la scène et l’action…'}
          leading={<MediaPicker kind="image" value={image} onChange={setImage} onError={(m) => setError({ message: m })} label="Ajouter une image de départ" />}
          cost={cost}
          busy={submitting}
          error={error}
          onSubmit={run}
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
              <PopoverChip label="Mouvement de caméra" value={camera} panelClassName="w-80">
                {(close) => (
                  <div className="grid grid-cols-2 gap-1.5">
                    {CAMERA_PRESETS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        aria-pressed={c.label === camera}
                        onClick={() => {
                          setCamera(c.label)
                          close()
                        }}
                        className={`overflow-hidden rounded-xl border text-left text-xs ${c.label === camera ? 'border-accent' : 'border-white/8 hover:border-white/25'}`}
                      >
                        <Art seed={`cam-${c.label}`} animated className="aspect-video w-full" />
                        <span className="block px-2 py-1.5">{c.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </PopoverChip>
              {!image && model.ratios.length > 1 && <Segmented label="Format" options={model.ratios} value={ratio} onChange={setRatio} />}
              {model.durations.length > 1 && <Segmented label="Durée" options={model.durations} value={duration} onChange={setDuration} format={(d) => `${d} s`} />}
              {model.resolutions.length > 1 && <Segmented label="Résolution" options={model.resolutions} value={resolution} onChange={setResolution} />}
            </>
          }
        />
      }
    />
  )
}
