import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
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

/** Reads a video's duration in the browser, for the price estimate. */
function probeDuration(src: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.onloadedmetadata = () => (Number.isFinite(v.duration) ? resolve(v.duration) : reject(new Error('unknown duration')))
    v.onerror = () => reject(new Error('unreadable'))
    v.src = src
  })
}

function ReframePage() {
  const { src } = Route.useSearch()
  const { jobs, loading, submitting, submit, remove } = useJobs(['reframe'])
  const [video, setVideo] = useState<string | null>(src ?? null)
  const [duration, setDuration] = useState<number | null>(null)
  const [ratio, setRatio] = useState<(typeof REFRAME.ratios)[number]>('9:16')
  const [resolution, setResolution] = useState<(typeof REFRAME.resolutions)[number]>('720p')
  const [error, setError] = useState<ComposerError | null>(null)

  // Price estimate only: the server re-reads the duration from the file before charging.
  useEffect(() => {
    setDuration(null)
    if (!video) return
    let cancelled = false
    probeDuration(video)
      .then((d) => !cancelled && setDuration(d))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [video])

  const input = { tool: 'reframe' as const, video: video ?? '', ratio, resolution, duration: duration ?? 0 }
  const cost = duration !== null ? quote(input) : null
  const tooLong = duration !== null && duration > REFRAME.maxSeconds

  return (
    <ToolLayout
      eyebrow="Vidéo"
      title="Recadrer une vidéo"
      description={`Adaptez une vidéo à un autre format : l’IA étend le cadre au lieu de rogner le sujet. Prix par seconde de vidéo : ${REFRAME.creditsPerSecond['720p']} crédits en 720p, ${REFRAME.creditsPerSecond['1080p']} en 1080p.`}
      engine={REFRAME.name}
      cost={cost}
      busy={submitting}
      error={error ?? (tooLong ? { message: `Vidéo trop longue : ${REFRAME.maxSeconds} s maximum.` } : null)}
      jobs={jobs}
      loading={loading}
      onRemove={remove}
      emptyHint="Vos vidéos recadrées apparaîtront ici."
      submitLabel="Recadrer"
      onSubmit={async () => {
        if (!video) return setError({ message: 'Ajoutez une vidéo.' })
        if (tooLong) return
        setError(null)
        const res = await submit(input)
        if (!res.ok) setError({ message: res.error, code: res.code })
      }}
    >
      <Field label="Vidéo" hint={duration !== null ? `${Math.ceil(duration)} s · ${REFRAME.maxSeconds} s max.` : `MP4 ou MOV · 4 Mo et ${REFRAME.maxSeconds} s max.`}>
        <MediaPicker kind="video" value={video} onChange={setVideo} onError={(m) => setError({ message: m })} label="Choisir une vidéo" className="aspect-video w-full" />
      </Field>
      <Field label="Nouveau format">
        <Segmented label="Format cible" options={REFRAME.ratios} value={ratio} onChange={setRatio} />
      </Field>
      <Field label="Résolution">
        <Segmented label="Résolution" options={REFRAME.resolutions} value={resolution} onChange={setResolution} />
      </Field>
    </ToolLayout>
  )
}
