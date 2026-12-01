import type { FormEvent, ReactNode } from 'react'
import { useAccount } from '~/lib/account'
import type { JobDTO } from '~/lib/jobs'
import { ErrorLine, type ComposerError } from './Composer'
import { GenerateButton, JobFeed } from './studio'
import { DemoBanner, SignInCard } from './Workspace'

/** Two-column frame for single-purpose tools: form on the left, results on the right. */
export function ToolLayout({
  eyebrow,
  title,
  description,
  engine,
  cost,
  busy,
  error,
  onSubmit,
  submitLabel,
  children,
  jobs,
  loading,
  onRemove,
  onReuse,
  emptyHint,
}: {
  eyebrow: string
  title: string
  description: string
  engine: string
  cost: number | null
  busy: boolean
  error: ComposerError | null
  onSubmit: () => void
  submitLabel?: string
  children: ReactNode
  jobs: JobDTO[]
  loading: boolean
  onRemove: (id: string) => void
  onReuse?: (job: JobDTO) => void
  emptyHint: string
}) {
  const { user } = useAccount()
  const handle = (e: FormEvent) => {
    e.preventDefault()
    if (!busy) onSubmit()
  }
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      <DemoBanner />
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[400px_1fr]">
        <form onSubmit={handle} className="space-y-5 rounded-3xl border border-white/8 bg-ink-900 p-5 lg:sticky lg:top-20">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
            <h1 className="mt-1 font-display text-2xl font-semibold">{title}</h1>
            <p className="mt-1 text-sm text-muted">{description}</p>
          </div>
          {children}
          <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-4">
            <span className="text-xs text-muted">{engine}</span>
            <GenerateButton cost={cost} busy={busy} label={submitLabel} />
          </div>
          {error && <ErrorLine error={error} />}
        </form>
        <div className="min-w-0">
          {loading ? (
            <div className="shimmer aspect-square w-full max-w-md rounded-xl" aria-busy="true" />
          ) : jobs.length > 0 ? (
            <JobFeed jobs={jobs} onRemove={onRemove} onReuse={onReuse} />
          ) : user ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-muted">{emptyHint}</p>
          ) : (
            <SignInCard action="utiliser cet outil" />
          )}
        </div>
      </div>
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

export const inputClass =
  'w-full rounded-xl border border-white/10 bg-ink-950 px-3 py-2.5 text-sm placeholder:text-muted/70 focus:border-white/30 focus:outline-none'

/** Reads `?src=` (an https URL of a previous result) for tools that start from an image. */
export const srcSearch = (search: Record<string, unknown>): { src?: string } => ({
  src: typeof search.src === 'string' && search.src.startsWith('https://') ? search.src : undefined,
})
