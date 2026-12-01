import { createFileRoute } from '@tanstack/react-router'
import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Art } from '~/components/Art'
import { Composer, type ComposerError } from '~/components/Composer'
import { OptionRow, PopoverChip, ReferenceList, Segmented, Stepper } from '~/components/studio'
import { Workspace } from '~/components/Workspace'
import { IMAGE_MODELS, RATIOS, RESOLUTION_MULTIPLIER, quote, type ImageResolution, type Ratio } from '~/lib/catalog'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/ai/image')({
  validateSearch: (search: Record<string, unknown>): { prompt?: string } => ({
    prompt: typeof search.prompt === 'string' ? search.prompt.slice(0, 2000) : undefined,
  }),
  head: () => ({ meta: [{ title: 'Créer une image · Prismora' }] }),
  component: ImagePage,
})

const EXAMPLES = [
  'Portrait d’une navigatrice au crépuscule, lumière dorée, grain argentique',
  'Ville côtière futuriste sous la pluie, néons reflétés, plan large',
  'Nature morte de fruits exotiques, studio, fond terracotta',
  'Forêt de pins dans la brume matinale, palette froide, 35 mm',
]

export function RatioGlyph({ ratio }: { ratio: string }) {
  const [w, h] = ratio.split(':').map(Number)
  const scale = 14 / Math.max(w, h)
  return <span className="inline-block rounded-[3px] border border-current" style={{ width: w * scale, height: h * scale }} aria-hidden="true" />
}

function ImagePage() {
  const search = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['image'])

  const [prompt, setPrompt] = useState(search.prompt ?? '')
  const [modelId, setModelId] = useState(IMAGE_MODELS[0].id)
  const [ratio, setRatio] = useState<Ratio>('3:4')
  const [resolution, setResolution] = useState<ImageResolution>('1K')
  const [count, setCount] = useState(1)
  const [references, setReferences] = useState<string[]>([])
  const [error, setError] = useState<ComposerError | null>(null)

  useEffect(() => {
    if (search.prompt) setPrompt(search.prompt)
  }, [search.prompt])

  const model = IMAGE_MODELS.find((m) => m.id === modelId) ?? IMAGE_MODELS[0]
  // Keep settings valid when switching model.
  useEffect(() => {
    if (!model.resolutions.includes(resolution)) setResolution(model.resolutions[0])
    if (count > model.maxImages) setCount(model.maxImages)
    if (!model.editEndpoint) setReferences([])
  }, [model]) // eslint-disable-line react-hooks/exhaustive-deps

  const input = { tool: 'image' as const, prompt, modelId, ratio, resolution, count, references }
  const cost = quote(input)

  const run = async () => {
    if (!prompt.trim()) return setError({ message: 'Décrivez d’abord l’image à générer.' })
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
      empty={
        <div className="mx-auto max-w-2xl pt-6 text-center md:pt-14">
          <div className="mx-auto mb-6 hidden w-56 grid-cols-3 gap-1.5 sm:grid" aria-hidden="true">
            {['a', 'b', 'c'].map((s, i) => (
              <div key={s} className={`overflow-hidden rounded-xl ${i === 1 ? '-translate-y-2' : ''}`} style={{ aspectRatio: '3 / 4' }}>
                <Art seed={`empty-${s}`} className="h-full w-full" animated />
              </div>
            ))}
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            Commencez à créer avec <span className="text-accent">{model.name}</span>
          </h1>
          <p className="mt-3 text-muted">Décrivez une scène, ajoutez jusqu’à 4 images de référence si besoin, choisissez un format et lancez la génération.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" onClick={() => setPrompt(ex)} className="rounded-full border border-white/10 px-3 py-1.5 text-sm text-muted transition-colors hover:border-white/25 hover:text-fg">
                {ex.split(',')[0]}
              </button>
            ))}
          </div>
        </div>
      }
      composer={
        <Composer
          prompt={prompt}
          onPromptChange={(v) => {
            setPrompt(v)
            if (error && !error.code) setError(null)
          }}
          placeholder={references.length ? 'Décrivez la modification ou la scène à partir des références…' : 'Décrivez l’image que vous imaginez…'}
          leading={model.editEndpoint ? <ReferenceList values={references} onChange={setReferences} onError={(m) => setError({ message: m })} max={4} label="Ajouter une image de référence" /> : undefined}
          cost={cost}
          busy={submitting}
          error={error}
          onSubmit={run}
          settings={
            <>
              <PopoverChip label="Modèle" value={model.name} icon={<Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />}>
                {(close) =>
                  IMAGE_MODELS.map((m) => (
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
                      aside={<span className="text-xs tabular-nums text-muted">{m.costPerImage} ✦</span>}
                    />
                  ))
                }
              </PopoverChip>
              <PopoverChip label="Format" value={ratio} icon={<RatioGlyph ratio={ratio} />} panelClassName="w-48">
                {(close) =>
                  RATIOS.map((r) => (
                    <OptionRow
                      key={r}
                      selected={r === ratio}
                      onSelect={() => {
                        setRatio(r)
                        close()
                      }}
                      title={
                        <span className="flex items-center gap-2">
                          <span className="grid w-4 place-items-center">
                            <RatioGlyph ratio={r} />
                          </span>
                          {r}
                        </span>
                      }
                    />
                  ))
                }
              </PopoverChip>
              {model.resolutions.length > 1 && (
                <Segmented label="Résolution" options={model.resolutions} value={resolution} onChange={setResolution} format={(r) => (RESOLUTION_MULTIPLIER[r] > 1 ? r : r)} />
              )}
              {model.maxImages > 1 && <Stepper label="Nombre d’images" value={count} min={1} max={model.maxImages} onChange={setCount} />}
            </>
          }
        />
      }
    />
  )
}
