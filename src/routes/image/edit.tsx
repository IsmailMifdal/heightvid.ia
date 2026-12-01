import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { ReferenceList, Segmented, Stepper } from '~/components/studio'
import { Field, ToolLayout, inputClass, srcSearch } from '~/components/ToolLayout'
import { IMAGE_EDIT, RATIOS, quote, type Ratio } from '~/lib/catalog'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/image/edit')({
  validateSearch: srcSearch,
  head: () => ({ meta: [{ title: 'Éditer une image · Prismora' }] }),
  component: EditPage,
})

function EditPage() {
  const { src } = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['edit'])
  const [refs, setRefs] = useState<string[]>(src ? [src] : [])
  const [prompt, setPrompt] = useState('')
  const [ratio, setRatio] = useState<Ratio>('1:1')
  const [count, setCount] = useState(1)
  const [error, setError] = useState<ComposerError | null>(null)
  const input = { tool: 'edit' as const, prompt, ratio, count, references: refs }

  return (
    <ToolLayout
      eyebrow="Image"
      title="Éditer une image"
      description="Décrivez la modification : changer un décor, une tenue, un style, ajouter ou retirer un élément. Plusieurs images peuvent être combinées."
      engine={IMAGE_EDIT.name}
      cost={quote(input)}
      busy={submitting}
      error={error}
      jobs={jobs}
      loading={loading}
      onRemove={remove}
      onReuse={(j) => setPrompt(j.prompt)}
      emptyHint="Vos images éditées apparaîtront ici."
      onSubmit={async () => {
        if (refs.length === 0) return setError({ message: 'Ajoutez au moins une image.' })
        if (!prompt.trim()) return setError({ message: 'Décrivez la modification souhaitée.' })
        setError(null)
        const res = await submit(input)
        if (!res.ok) setError({ message: res.error, code: res.code })
      }}
    >
      <Field label="Images" hint="1 à 4">
        <ReferenceList values={refs} onChange={setRefs} onError={(m) => setError({ message: m })} max={4} label="Ajouter une image" />
      </Field>
      <Field label="Modification">
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} maxLength={2000} className={inputClass} placeholder="Ex. : remplace le ciel par un coucher de soleil orangé, garde le personnage identique" />
      </Field>
      <Field label="Format">
        <Segmented label="Format" options={RATIOS} value={ratio} onChange={setRatio} />
      </Field>
      <Field label="Nombre d’images">
        <Stepper label="Nombre d’images" value={count} min={1} max={4} onChange={setCount} />
      </Field>
    </ToolLayout>
  )
}
