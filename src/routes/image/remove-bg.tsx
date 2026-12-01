import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { MediaPicker } from '~/components/studio'
import { Field, ToolLayout, srcSearch } from '~/components/ToolLayout'
import { IMAGE_TOOLS, quote } from '~/lib/catalog'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/image/remove-bg')({
  validateSearch: srcSearch,
  head: () => ({ meta: [{ title: 'Détourage · Prismora' }] }),
  component: RemoveBgPage,
})

function RemoveBgPage() {
  const { src } = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['remove-bg'])
  const [image, setImage] = useState<string | null>(src ?? null)
  const [error, setError] = useState<ComposerError | null>(null)
  const input = { tool: 'remove-bg' as const, image: image ?? '' }

  return (
    <ToolLayout
      eyebrow="Image"
      title="Détourage"
      description="Supprimez l’arrière-plan d’une photo et récupérez un PNG transparent, prêt pour vos montages."
      engine={IMAGE_TOOLS.removeBg.name}
      cost={quote(input)}
      busy={submitting}
      error={error}
      jobs={jobs}
      loading={loading}
      onRemove={remove}
      emptyHint="Vos images détourées apparaîtront ici."
      submitLabel="Détourer"
      onSubmit={async () => {
        if (!image) return setError({ message: 'Ajoutez une image.' })
        setError(null)
        const res = await submit(input)
        if (!res.ok) setError({ message: res.error, code: res.code })
      }}
    >
      <Field label="Image">
        <MediaPicker kind="image" value={image} onChange={setImage} onError={(m) => setError({ message: m })} label="Choisir une image" className="aspect-square w-full" />
      </Field>
    </ToolLayout>
  )
}
