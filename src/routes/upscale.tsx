import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { MediaPicker, OptionRow, Segmented } from '~/components/studio'
import { Field, ToolLayout, inputClass, srcSearch } from '~/components/ToolLayout'
import { UPSCALERS, quote, type UpscalerId } from '~/lib/catalog'
import { loadImage } from '~/lib/files'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/upscale')({
  validateSearch: srcSearch,
  head: () => ({ meta: [{ title: 'Upscale · Prismora' }] }),
  component: UpscalePage,
})

function UpscalePage() {
  const { src } = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['upscale'])
  const [image, setImage] = useState<string | null>(src ?? null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [engineId, setEngineId] = useState<UpscalerId>(UPSCALERS[0].id)
  const [factor, setFactor] = useState<2 | 4>(2)
  const [prompt, setPrompt] = useState('')
  const [error, setError] = useState<ComposerError | null>(null)

  // Price estimate only: the server re-reads the dimensions from the file before charging.
  useEffect(() => {
    setSize(null)
    if (!image) return
    let cancelled = false
    loadImage(image)
      .then((img) => !cancelled && setSize({ width: img.naturalWidth, height: img.naturalHeight }))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [image])

  const input = { tool: 'upscale' as const, engine: engineId, image: image ?? '', factor, prompt, width: size?.width ?? 0, height: size?.height ?? 0 }
  const cost = size ? quote(input) : null
  const engine = UPSCALERS.find((e) => e.id === engineId) ?? UPSCALERS[0]

  return (
    <ToolLayout
      eyebrow="Image"
      title="Upscale"
      description={`Agrandissez une image ×2 ou ×4 en recréant les détails fins. Prix : ${engine.creditsPerMegapixel.toLocaleString('fr-FR')} crédit(s) par mégapixel de sortie.`}
      engine={engine.name}
      cost={cost}
      busy={submitting}
      error={error}
      jobs={jobs}
      loading={loading}
      onRemove={remove}
      emptyHint="Vos images agrandies apparaîtront ici."
      submitLabel="Agrandir"
      onSubmit={async () => {
        if (!image) return setError({ message: 'Ajoutez une image.' })
        setError(null)
        const res = await submit(input)
        if (!res.ok) setError({ message: res.error, code: res.code })
      }}
    >
      <Field label="Image" hint={size ? `${size.width}×${size.height} → ${size.width * factor}×${size.height * factor}` : '2048 px max. en entrée'}>
        <MediaPicker kind="image" value={image} onChange={setImage} onError={(m) => setError({ message: m })} label="Choisir une image" className="aspect-square w-full" />
      </Field>
      <Field label="Moteur">
        <div className="rounded-xl border border-white/8 p-1">
          {UPSCALERS.map((e) => (
            <OptionRow key={e.id} selected={e.id === engineId} onSelect={() => setEngineId(e.id)} title={e.name} subtitle={e.tagline} />
          ))}
        </div>
      </Field>
      <Field label="Facteur">
        <Segmented label="Facteur d’agrandissement" options={[2, 4] as const} value={factor} onChange={setFactor} format={(f) => `×${f}`} />
      </Field>
      {engine.usesPrompt && (
        <Field label="Indication (facultatif)">
          <input value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={500} className={inputClass} placeholder="Ex. : portrait, peau naturelle, net" />
        </Field>
      )}
    </ToolLayout>
  )
}
