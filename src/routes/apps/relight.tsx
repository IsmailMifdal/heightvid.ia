import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { MediaPicker } from '~/components/studio'
import { Field, ToolLayout, inputClass, srcSearch } from '~/components/ToolLayout'
import { IMAGE_TOOLS, quote } from '~/lib/catalog'
import { loadImage } from '~/lib/files'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/apps/relight')({
  validateSearch: srcSearch,
  head: () => ({ meta: [{ title: 'Relight · Prismora' }] }),
  component: RelightPage,
})

const PRESETS = [
  'golden hour sunlight from the left, warm tones',
  'neon lights, pink and blue rim light, night city',
  'soft studio lighting, white background',
  'dramatic low-key lighting, single spotlight from above',
  'overcast daylight, soft shadows',
]
const LABELS = ['Heure dorée', 'Néons', 'Studio doux', 'Clair-obscur', 'Jour nuageux']

function RelightPage() {
  const { src } = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['relight'])
  const [image, setImage] = useState<string | null>(src ?? null)
  const [prompt, setPrompt] = useState(PRESETS[0])
  const [error, setError] = useState<ComposerError | null>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)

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

  const input = { tool: 'relight' as const, image: image ?? '', prompt, width: size?.width ?? 0, height: size?.height ?? 0 }

  return (
    <ToolLayout
      eyebrow="Image"
      title="Relight"
      description={`Réécrivez la lumière d’une photo : direction, couleur, ambiance. Le sujet est conservé. Prix : ${IMAGE_TOOLS.relight.creditsPerMegapixel} crédits par mégapixel (${IMAGE_TOOLS.relight.minCost} minimum).`}
      engine={IMAGE_TOOLS.relight.name}
      cost={size ? quote(input) : null}
      busy={submitting}
      error={error}
      jobs={jobs}
      loading={loading}
      onRemove={remove}
      onReuse={(j) => setPrompt(j.prompt)}
      emptyHint="Vos images rééclairées apparaîtront ici."
      onSubmit={async () => {
        if (!image) return setError({ message: 'Ajoutez une image.' })
        if (!prompt.trim()) return setError({ message: 'Décrivez l’éclairage voulu.' })
        setError(null)
        const res = await submit(input)
        if (!res.ok) setError({ message: res.error, code: res.code })
      }}
    >
      <Field label="Image">
        <MediaPicker kind="image" value={image} onChange={setImage} onError={(m) => setError({ message: m })} label="Choisir une image" className="aspect-square w-full" />
      </Field>
      <Field label="Éclairage" hint="en anglais de préférence">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p, i) => (
            <button key={p} type="button" onClick={() => setPrompt(p)} aria-pressed={prompt === p} className={`rounded-full border px-2.5 py-1 text-xs ${prompt === p ? 'border-accent text-fg' : 'border-white/10 text-muted hover:text-fg'}`}>
              {LABELS[i]}
            </button>
          ))}
        </div>
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={2} maxLength={500} className={inputClass} />
      </Field>
    </ToolLayout>
  )
}
