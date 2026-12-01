import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { MediaPicker, Segmented } from '~/components/studio'
import { Field, ToolLayout, srcSearch } from '~/components/ToolLayout'
import { REFRAME, quote } from '~/lib/catalog'
import { useJobs } from '~/lib/jobs'

export const Route = createFileRoute('/ai/video/reframe')({
  validateSearch: srcSearch,
  head: () => ({ meta: [{ title: 'Recadrer une vidéo · Prismora' }] }),
  component: ReframePage,
})

function ReframePage() {
  const { src } = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['reframe'])
  const [video, setVideo] = useState<string | null>(src ?? null)
  const [ratio, setRatio] = useState<(typeof REFRAME.ratios)[number]>('9:16')
  const [error, setError] = useState<ComposerError | null>(null)
  const input = { tool: 'reframe' as const, video: video ?? '', ratio }

  return (
    <ToolLayout
      eyebrow="Vidéo"
      title="Recadrer une vidéo"
      description="Adaptez une vidéo à un autre format : l’IA étend le cadre au lieu de rogner le sujet."
      engine={REFRAME.name}
      cost={quote(input)}
      busy={submitting}
      error={error}
      jobs={jobs}
      loading={loading}
      onRemove={remove}
      emptyHint="Vos vidéos recadrées apparaîtront ici."
      submitLabel="Recadrer"
      onSubmit={async () => {
        if (!video) return setError({ message: 'Ajoutez une vidéo.' })
        setError(null)
        const res = await submit(input)
        if (!res.ok) setError({ message: res.error, code: res.code })
      }}
    >
      <Field label="Vidéo" hint="MP4, MOV ou WebM · 4 Mo max.">
        <MediaPicker kind="video" value={video} onChange={setVideo} onError={(m) => setError({ message: m })} label="Choisir une vidéo" className="aspect-video w-full" />
      </Field>
      <Field label="Nouveau format">
        <Segmented label="Format cible" options={REFRAME.ratios} value={ratio} onChange={setRatio} />
      </Field>
    </ToolLayout>
  )
}
