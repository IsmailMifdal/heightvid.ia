import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { MediaPicker, Segmented } from '~/components/studio'
import { Field, ToolLayout, inputClass, srcSearch } from '~/components/ToolLayout'
import { IMAGE_TOOLS, quote } from '~/lib/catalog'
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
  const [factor, setFactor] = useState<2 | 4>(2)
  const [prompt, setPrompt] = useState('')
  const [error, setError] = useState<ComposerError | null>(null)
  const input = { tool: 'upscale' as const, image: image ?? '', factor, prompt }

  return (
    <ToolLayout
      eyebrow="Image"
      title="Upscale"
      description="Agrandissez une image ×2 ou ×4 en recréant les détails fins (peau, textures, texte)."
      engine={IMAGE_TOOLS.upscale.name}
      cost={quote(input)}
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
      <Field label="Image" hint="2048 px max. en entrée">
        <MediaPicker kind="image" value={image} onChange={setImage} onError={(m) => setError({ message: m })} label="Choisir une image" className="aspect-square w-full" />
      </Field>
      <Field label="Facteur">
        <Segmented label="Facteur d’agrandissement" options={[2, 4] as const} value={factor} onChange={setFactor} format={(f) => `×${f}`} />
      </Field>
      <Field label="Indication (facultatif)">
        <input value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={500} className={inputClass} placeholder="Ex. : portrait, peau naturelle, net" />
      </Field>
    </ToolLayout>
  )
}
