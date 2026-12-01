import { createFileRoute } from '@tanstack/react-router'
import { GraduationCap, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Art } from '~/components/Art'
import { Composer } from '~/components/Composer'
import { JobFeed, OptionRow, PopoverChip, ReferencePicker, Segmented, Stepper } from '~/components/studio'
import { IMAGE_MODELS, IMAGE_RESOLUTIONS, RATIOS, imageCost, type ImageResolution, type Ratio } from '~/lib/catalog'
import { useCredits } from '~/lib/credits'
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

function RatioGlyph({ ratio }: { ratio: Ratio }) {
  const [w, h] = ratio.split(':').map(Number)
  const scale = 14 / Math.max(w, h)
  return <span className="inline-block rounded-[3px] border border-current" style={{ width: w * scale, height: h * scale }} aria-hidden="true" />
}

function ImagePage() {
  const search = Route.useSearch()
  const { spend } = useCredits()
  const { jobs, submit, remove, clear } = useJobs('image')

  const [prompt, setPrompt] = useState(search.prompt ?? '')
  const [modelId, setModelId] = useState(IMAGE_MODELS[0].id)
  const [ratio, setRatio] = useState<Ratio>('3:4')
  const [resolution, setResolution] = useState<ImageResolution>('1K')
  const [count, setCount] = useState(1)
  const [error, setError] = useState<'empty' | 'credits' | null>(null)

  useEffect(() => {
    if (search.prompt) setPrompt(search.prompt)
  }, [search.prompt])

  const model = IMAGE_MODELS.find((m) => m.id === modelId) ?? IMAGE_MODELS[0]
  const cost = imageCost(modelId, resolution, count)

  const generate = () => {
    if (!prompt.trim()) return setError('empty')
    if (!spend(cost)) return setError('credits')
    setError(null)
    submit({ prompt: prompt.trim(), modelName: model.name, ratio, count, cost, tags: [resolution] })
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-6xl flex-col px-4">
      <div className="flex-1 py-8">
        {jobs.length === 0 ? (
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
            <p className="mt-3 text-muted">Décrivez une scène, choisissez un format, et lancez la génération. Chaque image coûte des crédits selon le modèle et la résolution.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" onClick={() => setPrompt(ex)} className="rounded-full border border-white/10 px-3 py-1.5 text-sm text-muted transition-colors hover:border-white/25 hover:text-fg">
                  {ex.split(',')[0]}
                </button>
              ))}
            </div>
            <a href="#academie" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-violet/10 px-4 py-2.5 text-sm text-violet hover:bg-violet/15">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Académie : 10 règles pour écrire un bon prompt
            </a>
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
          placeholder="Décrivez l’image que vous imaginez…"
          leading={<ReferencePicker accept="image/*" label="Ajouter une image de référence" />}
          cost={cost}
          error={error}
          onSubmit={generate}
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
                      aside={<span className="text-xs tabular-nums text-muted">{m.baseCost} ✦</span>}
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
              <Segmented label="Résolution" options={IMAGE_RESOLUTIONS.map((r) => r.id)} value={resolution} onChange={setResolution} />
              <Stepper label="Nombre d’images" value={count} min={1} max={4} onChange={setCount} />
            </>
          }
        />
      </div>
    </div>
  )
}
