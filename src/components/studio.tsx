import { Link } from '@tanstack/react-router'
import { Check, ChevronDown, Download, Loader2, Minus, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { imageToDataUri, videoToDataUri } from '~/lib/files'
import { useAccount } from '~/lib/account'
import type { JobDTO } from '~/lib/jobs'
import type { Output } from '~/server/fal'
import { Art } from './Art'

/* ---------- Popover chip used in the composers ---------- */

export function PopoverChip({
  label,
  value,
  icon,
  children,
  panelClassName = 'w-72',
}: {
  label: string
  value: ReactNode
  icon?: ReactNode
  children: (close: () => void) => ReactNode
  panelClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm transition-colors ${open ? 'border-white/25 bg-white/8' : 'border-white/8 bg-white/4 hover:border-white/18'}`}
      >
        {icon}
        <span className="whitespace-nowrap">{value}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={label}
          className={`absolute bottom-full left-0 z-30 mb-2 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-ink-900 p-2 shadow-2xl shadow-black/60 ${panelClassName}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export function OptionRow({
  selected,
  onSelect,
  title,
  subtitle,
  aside,
}: {
  selected: boolean
  onSelect: () => void
  title: ReactNode
  subtitle?: ReactNode
  aside?: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${selected ? 'bg-white/8' : 'hover:bg-white/5'}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{title}</span>
        {subtitle && <span className="block truncate text-xs text-muted">{subtitle}</span>}
      </span>
      {aside}
      <Check className={`h-4 w-4 shrink-0 ${selected ? 'text-accent' : 'invisible'}`} aria-hidden="true" />
    </button>
  )
}

/* ---------- Segmented control and stepper ---------- */

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  format = String,
}: {
  label: string
  options: readonly T[]
  value: T
  onChange: (v: T) => void
  format?: (v: T) => string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex h-9 items-center rounded-xl border border-white/8 bg-white/4 p-0.5">
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          role="radio"
          aria-checked={o === value}
          onClick={() => onChange(o)}
          className={`h-full rounded-[10px] px-2.5 text-sm transition-colors ${o === value ? 'bg-white/12 text-fg' : 'text-muted hover:text-fg'}`}
        >
          {format(o)}
        </button>
      ))}
    </div>
  )
}

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex h-9 items-center rounded-xl border border-white/8 bg-white/4" role="group" aria-label={label}>
      <button type="button" className="grid h-full w-8 place-items-center text-muted hover:text-fg disabled:opacity-30" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label="Moins">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">
        {value}/{max}
      </span>
      <button type="button" className="grid h-full w-8 place-items-center text-muted hover:text-fg disabled:opacity-30" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="Plus">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

/* ---------- Generate button with live cost ---------- */

/** `cost` null = not known yet (e.g. waiting for a file's metadata). */
export function GenerateButton({ cost, busy, label = 'Générer' }: { cost: number | null; busy?: boolean; label?: string }) {
  const { user } = useAccount()
  return (
    <button
      type="submit"
      disabled={busy}
      className="flex h-11 shrink-0 disabled:opacity-70 items-center gap-2 rounded-xl bg-accent px-5 font-semibold text-ink-950 shadow-lg shadow-accent/20 transition hover:brightness-110 active:scale-[0.98]"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {label}
      <span className="flex items-center gap-0.5 rounded-md bg-ink-950/15 px-1.5 py-0.5 text-sm tabular-nums">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        {user?.unlimited ? 0 : (cost ?? '…')}
        <span className="sr-only"> crédits</span>
      </span>
    </button>
  )
}

/* ---------- Results feed ---------- */

function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000)
  if (s < 60) return 'à l’instant'
  const m = Math.round(s / 60)
  if (m < 60) return `il y a ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `il y a ${h} h`
  return new Date(ts).toLocaleDateString('fr-FR')
}

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const s = Math.max(0, Math.round((now - since) / 1000))
  return <>{s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`}</>
}

/** Follow-up tools offered on a finished image. */
const IMAGE_ACTIONS = [
  { label: 'Upscale', to: '/upscale' },
  { label: 'Éditer', to: '/image/edit' },
  { label: 'Animer', to: '/ai/video' },
  { label: 'Détourer', to: '/image/remove-bg' },
] as const

function OutputTile({ job, output, index }: { job: JobDTO; output: Output; index: number }) {
  const ratio = job.ratio ? job.ratio.replace(':', ' / ') : undefined
  if (output.type === 'mock') {
    if (job.kind === 'audio') {
      return <div className="rounded-xl border border-white/8 bg-ink-850 p-4 text-sm text-muted">Mode démo : l’audio sera généré une fois la clé fal.ai configurée.</div>
    }
    return (
      <figure className="relative overflow-hidden rounded-xl bg-ink-850" style={{ aspectRatio: ratio ?? '1 / 1' }}>
        <Art seed={`${job.prompt}|${job.id}|${index}`} animated={job.kind === 'video'} className="absolute inset-0 h-full w-full" label={`Aperçu de démonstration : ${job.prompt}`} />
        <span className="absolute left-2 top-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[11px] backdrop-blur">Démo</span>
      </figure>
    )
  }
  if (output.type === 'audio') {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-white/8 bg-ink-850 p-3">
        <audio controls src={output.url} className="w-full" preload="metadata" />
        <a href={output.url} download target="_blank" rel="noreferrer" className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-fg" aria-label="Télécharger l’audio">
          <Download className="h-4 w-4" />
        </a>
      </div>
    )
  }
  if (output.type === 'video') {
    return (
      <figure className="group relative overflow-hidden rounded-xl bg-ink-850" style={ratio ? { aspectRatio: ratio } : undefined}>
        <video src={output.url} controls loop playsInline preload="metadata" className="h-full w-full object-contain" />
        <a href={output.url} download target="_blank" rel="noreferrer" className="absolute right-2 top-2 rounded-lg bg-black/55 p-1.5 opacity-0 backdrop-blur transition group-hover:opacity-100 focus-visible:opacity-100" aria-label="Télécharger la vidéo">
          <Download className="h-4 w-4" />
        </a>
      </figure>
    )
  }
  if (output.type === 'image') {
    return (
      <figure className="group relative overflow-hidden rounded-xl bg-ink-850">
        <img src={output.url} alt={job.prompt} loading="lazy" className="h-auto w-full" />
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          {IMAGE_ACTIONS.map((a) => (
            <Link key={a.to} to={a.to} search={{ src: output.url }} className="rounded-lg bg-black/60 px-2 py-1 text-xs backdrop-blur hover:bg-black/80">
              {a.label}
            </Link>
          ))}
        </div>
        <a href={output.url} download target="_blank" rel="noreferrer" className="absolute right-2 top-2 rounded-lg bg-black/55 p-1.5 opacity-0 backdrop-blur transition group-hover:opacity-100 focus-visible:opacity-100" aria-label="Télécharger l’image">
          <Download className="h-4 w-4" />
        </a>
      </figure>
    )
  }
  return (
    <a href={output.url} target="_blank" rel="noreferrer" className="block rounded-xl border border-white/8 bg-ink-850 p-4 text-sm underline">
      Ouvrir le fichier généré
    </a>
  )
}

/** A short being made: overall progress, and each scene's picture as soon as it exists. */
function ShortTile({ job, short }: { job: JobDTO; short: NonNullable<JobDTO['short']> }) {
  const percent = Math.round((short.done / short.total) * 100)
  return (
    <div className="space-y-3 rounded-2xl border border-white/8 bg-ink-900 p-4">
      <div className="flex items-center justify-between gap-3 text-sm">
        <p className="flex items-center gap-2" aria-live="polite">
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          {short.phase}
        </p>
        <span className="tabular-nums text-xs text-muted">
          <Elapsed since={job.createdAt} />
        </span>
      </div>
      <div role="progressbar" aria-label="Avancement du short" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-1.5 overflow-hidden rounded-full bg-white/8">
        <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </div>
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {short.scenes.map((scene, i) => (
          <li key={i} className={`relative aspect-[9/16] overflow-hidden rounded-lg bg-ink-850 ${scene.image ? '' : 'shimmer'}`}>
            {scene.image && <img src={scene.image} alt={`Scène ${i + 1}`} className="h-full w-full object-cover" />}
            {scene.animated && (
              <span className="absolute bottom-1 right-1 rounded bg-black/60 p-0.5" title="Scène animée">
                <Check className="h-3 w-3" aria-label="Scène animée" />
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted">Comptez quelques minutes. Vous pouvez quitter la page : la création reprend là où elle en est quand vous revenez.</p>
    </div>
  )
}

function RunningTile({ job }: { job: JobDTO }) {
  const ratio = job.ratio ? job.ratio.replace(':', ' / ') : job.kind === 'audio' ? undefined : '1 / 1'
  return (
    <div className={`shimmer grid place-items-center rounded-xl ${job.kind === 'audio' ? 'h-16' : ''}`} style={ratio ? { aspectRatio: ratio } : undefined}>
      <p className="flex items-center gap-2 text-xs text-muted" aria-live="polite">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        {job.progress === 'queued' ? 'En file d’attente' : 'Génération'} · <Elapsed since={job.createdAt} />
      </p>
    </div>
  )
}

export function JobFeed({ jobs, onReuse, onRemove }: { jobs: JobDTO[]; onReuse?: (job: JobDTO) => void; onRemove: (id: string) => void }) {
  return (
    <section aria-label="Historique des générations" className="space-y-8">
      <h2 className="text-sm font-medium text-muted">Historique · {jobs.length}</h2>
      {jobs.map((job) => {
        const n = job.status === 'done' ? job.outputs.length : job.count
        const cols = job.kind === 'audio' ? 'grid-cols-1 max-w-2xl' : n === 1 ? 'grid-cols-1 max-w-md' : n === 2 ? 'grid-cols-2 max-w-3xl' : 'grid-cols-2 md:grid-cols-4'
        return (
          <article key={job.id} className="space-y-3">
            <header className="flex flex-wrap items-start gap-x-3 gap-y-1">
              <p className="min-w-0 flex-1 whitespace-pre-line text-sm leading-relaxed text-fg/90">{job.prompt}</p>
              <div className="flex items-center gap-1">
                {onReuse && (
                  <button type="button" onClick={() => onReuse(job)} className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-fg" aria-label="Réutiliser le prompt">
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
                {job.status !== 'running' && (
                  <button type="button" onClick={() => onRemove(job.id)} className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-fg" aria-label="Supprimer de l’historique">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="flex w-full flex-wrap gap-1.5 text-[11px] text-muted">
                {[job.modelName, job.ratio, ...job.tags].filter(Boolean).map((t) => (
                  <span key={t} className="rounded-md border border-white/8 px-1.5 py-0.5">
                    {t}
                  </span>
                ))}
                <span className="px-1 py-0.5">
                  {timeAgo(job.createdAt)} · {job.cost > 0 ? `${job.cost} crédits` : 'offert'}{job.provider === 'mock' ? ' · démo' : ''}
                </span>
              </div>
            </header>
            {job.status === 'failed' ? (
              <p role="status" className="rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm text-accent-soft">
                Échec : {job.error ?? 'erreur inconnue'}.{job.cost > 0 && ` Les ${job.cost} crédits ont été remboursés.`}
              </p>
            ) : job.status === 'running' && job.short ? (
              <ShortTile job={job} short={job.short} />
            ) : (
              <div className={`grid gap-2 ${job.short ? 'max-w-xs grid-cols-1' : cols}`}>
                {job.status === 'running'
                  ? Array.from({ length: job.kind === 'audio' ? 1 : job.count }, (_, i) => <RunningTile key={i} job={job} />)
                  : job.outputs.map((o, i) => <OutputTile key={i} job={job} output={o} index={i} />)}
              </div>
            )}
            {job.status === 'done' && job.error && (
              <p role="status" className="rounded-xl border border-white/8 bg-ink-900 p-3 text-sm text-muted">
                {job.error}
              </p>
            )}
          </article>
        )
      })}
    </section>
  )
}

/* ---------- File pickers (images are downscaled client-side) ---------- */

export function MediaPicker({
  kind,
  value,
  onChange,
  onError,
  label,
  className = 'h-14 w-14',
}: {
  kind: 'image' | 'video'
  value: string | null
  onChange: (v: string | null) => void
  onError: (message: string) => void
  label: string
  className?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  if (value) {
    return (
      <div className={`relative shrink-0 overflow-hidden rounded-xl border border-white/10 bg-ink-850 ${className}`}>
        {kind === 'video' ? <video src={value} className="h-full w-full object-cover" muted playsInline /> : <img src={value} alt={label} className="h-full w-full object-cover" />}
        <button type="button" onClick={() => onChange(null)} className="absolute right-1 top-1 rounded-md bg-black/65 px-1.5 text-sm leading-6" aria-label={`Retirer : ${label}`}>
          ×
        </button>
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className={`grid shrink-0 place-items-center rounded-xl border border-dashed border-white/15 text-muted transition-colors hover:border-white/35 hover:text-fg ${className}`}
        aria-label={label}
        title={label}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={kind === 'video' ? 'video/mp4,video/quicktime,video/webm' : 'image/jpeg,image/png,image/webp'}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          setBusy(true)
          try {
            onChange(kind === 'video' ? await videoToDataUri(file) : await imageToDataUri(file))
          } catch (err) {
            onError(err instanceof Error ? err.message : 'Fichier illisible.')
          } finally {
            setBusy(false)
          }
        }}
      />
    </>
  )
}

export function ReferenceList({ values, onChange, onError, max, label }: { values: string[]; onChange: (v: string[]) => void; onError: (m: string) => void; max: number; label: string }) {
  return (
    <div className="flex shrink-0 gap-2">
      {values.map((v, i) => (
        <MediaPicker key={i} kind="image" value={v} label={`${label} ${i + 1}`} onError={onError} onChange={(nv) => onChange(nv ? values.map((x, j) => (j === i ? nv : x)) : values.filter((_, j) => j !== i))} />
      ))}
      {values.length < max && <MediaPicker kind="image" value={null} label={label} onError={onError} onChange={(nv) => nv && onChange([...values, nv])} />}
    </div>
  )
}
