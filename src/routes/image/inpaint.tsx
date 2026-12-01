import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { MaskPainter } from '~/components/MaskPainter'
import { MediaPicker } from '~/components/studio'
import { Field, ToolLayout, inputClass, srcSearch } from '~/components/ToolLayout'
import { IMAGE_TOOLS, quote } from '~/lib/catalog'
import { loadImage } from '~/lib/files'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/image/inpaint')({
  validateSearch: srcSearch,
  head: () => ({ meta: [{ title: 'Inpaint · Prismora' }] }),
  component: InpaintPage,
})

function InpaintPage() {
  const { src } = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['inpaint'])
  const [image, setImage] = useState<string | null>(src ?? null)
  const [mask, setMask] = useState<string | null>(null)
  const [prompt, setPrompt] = useState('')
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

  const input = { tool: 'inpaint' as const, prompt, image: image ?? '', mask: mask ?? '', width: size?.width ?? 0, height: size?.height ?? 0 }

  return (
    <ToolLayout
      eyebrow="Image"
      title="Inpaint"
      description={`Peignez la zone à remplacer, puis décrivez ce qui doit y apparaître. Le reste de l’image est conservé. Prix : ${IMAGE_TOOLS.inpaint.creditsPerMegapixel} crédits par mégapixel (${IMAGE_TOOLS.inpaint.minCost} minimum).`}
      engine={IMAGE_TOOLS.inpaint.name}
      cost={size ? quote(input) : null}
      busy={submitting}
      error={error}
      jobs={jobs}
      loading={loading}
      onRemove={remove}
      emptyHint="Vos retouches apparaîtront ici."
      onSubmit={async () => {
        if (!image) return setError({ message: 'Ajoutez une image.' })
        if (!mask) return setError({ message: 'Peignez la zone à régénérer sur l’image.' })
        if (!prompt.trim()) return setError({ message: 'Décrivez ce qui doit apparaître dans la zone.' })
        setError(null)
        const res = await submit(input)
        if (!res.ok) setError({ message: res.error, code: res.code })
      }}
    >
      <Field label="Image">
        {image ? (
          <>
            <MaskPainter image={image} onMaskChange={setMask} />
            <button type="button" onClick={() => setImage(null)} className="text-xs text-muted underline hover:text-fg">
              Changer d’image
            </button>
          </>
        ) : (
          <MediaPicker kind="image" value={null} onChange={setImage} onError={(m) => setError({ message: m })} label="Choisir une image" className="h-40 w-full" />
        )}
      </Field>
      <Field label="À la place">
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={1500} className={inputClass} placeholder="Ex. : un vase de tournesols sur la table" />
      </Field>
    </ToolLayout>
  )
}
