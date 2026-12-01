import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { ReferenceList, Segmented, Stepper } from '~/components/studio'
import { Field, ToolLayout, inputClass, srcSearch } from '~/components/ToolLayout'
import { IMAGE_EDIT, RATIOS, quote, type Ratio } from '~/lib/catalog'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/image/character')({
  validateSearch: srcSearch,
  head: () => ({ meta: [{ title: 'Personnage · Prismora' }] }),
  component: CharacterPage,
})

const SCENES = ['en randonnée en montagne, lumière du matin', 'dans un café parisien, plan rapproché', 'sur scène sous des projecteurs', 'en tenue de soirée, studio photo']

function CharacterPage() {
  const { src } = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['edit'])
  const [refs, setRefs] = useState<string[]>(src ? [src] : [])
  const [scene, setScene] = useState('')
  const [ratio, setRatio] = useState<Ratio>('3:4')
  const [count, setCount] = useState(2)
  const [error, setError] = useState<ComposerError | null>(null)
  const prompt = `Same person as in the reference images, keep the face, hair and identity exactly the same. New scene: ${scene.trim()}`
  const input = { tool: 'edit' as const, prompt, ratio, count, references: refs }

  return (
    <ToolLayout
      eyebrow="Image"
      title="Personnage cohérent"
      description="Ajoutez 1 à 4 photos de la même personne, puis décrivez une nouvelle scène : le visage reste le même d’une image à l’autre."
      engine={IMAGE_EDIT.name}
      cost={quote(input)}
      busy={submitting}
      error={error}
      jobs={jobs}
      loading={loading}
      onRemove={remove}
      emptyHint="Vos déclinaisons du personnage apparaîtront ici."
      onSubmit={async () => {
        if (refs.length === 0) return setError({ message: 'Ajoutez au moins une photo du personnage.' })
        if (!scene.trim()) return setError({ message: 'Décrivez la nouvelle scène.' })
        setError(null)
        const res = await submit(input)
        if (!res.ok) setError({ message: res.error, code: res.code })
      }}
    >
      <Field label="Photos du personnage" hint="même personne, 1 à 4">
        <ReferenceList values={refs} onChange={setRefs} onError={(m) => setError({ message: m })} max={4} label="Ajouter une photo" />
      </Field>
      <Field label="Nouvelle scène">
        <textarea value={scene} onChange={(e) => setScene(e.target.value)} rows={3} maxLength={1500} className={inputClass} placeholder="Ex. : en astronaute sur Mars, plan large, lumière rasante" />
        <div className="flex flex-wrap gap-1.5">
          {SCENES.map((s) => (
            <button key={s} type="button" onClick={() => setScene(s)} className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-muted hover:border-white/25 hover:text-fg">
              {s.split(',')[0]}
            </button>
          ))}
        </div>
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
