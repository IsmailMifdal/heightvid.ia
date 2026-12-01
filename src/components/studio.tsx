import { Check, ChevronDown, Download, Loader2, Minus, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Job } from '~/lib/jobs'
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

export function GenerateButton({ cost, busy }: { cost: number; busy?: boolean }) {
  return (
    <button
      type="submit"
      className="flex h-11 items-center gap-2 rounded-xl bg-accent px-5 font-semibold text-ink-950 shadow-lg shadow-accent/20 transition hover:brightness-110 active:scale-[0.98]"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      Générer
      <span className="flex items-center gap-0.5 rounded-md bg-ink-950/15 px-1.5 py-0.5 text-sm tabular-nums">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        {cost}
        <span className="sr-only"> crédits</span>
      </span>
    </button>
  )
}

/* ---------- Results feed ---------- */

function downloadSvg(figure: HTMLElement | null, name: string) {
  const svg = figure?.querySelector('svg')
  if (!svg) return
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name}.svg`
  a.click()
  URL.revokeObjectURL(url)
}

function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000)
  if (s < 60) return 'à l’instant'
  const m = Math.round(s / 60)
  if (m < 60) return `il y a ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `il y a ${h} h`
  return new Date(ts).toLocaleDateString('fr-FR')
}

function Tile({ job, index }: { job: Job; index: number }) {
  const ref = useRef<HTMLElement>(null)
  const isVideo = job.kind === 'video'
  const seed = `${job.prompt}|${job.modelName}|${job.id}|${index}`

  return (
    <figure ref={ref} className="group relative overflow-hidden rounded-xl bg-ink-850" style={{ aspectRatio: job.ratio.replace(':', ' / ') }}>
      {job.status === 'running' ? (
        <div className="shimmer absolute inset-0 grid place-items-center">
          <div className="w-1/2 max-w-40 text-center">
            <div className="h-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-accent transition-[width] duration-100" style={{ width: `${job.progress}%` }} />
            </div>
            <p className="mt-2 text-xs tabular-nums text-muted">{Math.round(job.progress)} %</p>
          </div>
        </div>
      ) : (
        <>
          <Art seed={seed} animated={isVideo} className="absolute inset-0 h-full w-full" label={`Résultat simulé : ${job.prompt}`} />
          {isVideo && (
            <span className="absolute bottom-2 left-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[11px] tabular-nums backdrop-blur">
              {job.tags.find((t) => t.endsWith(' s')) ?? ''}
            </span>
          )}
          <button
            type="button"
            onClick={() => downloadSvg(ref.current, `prismora-${job.id}-${index + 1}`)}
            className="absolute right-2 top-2 rounded-lg bg-black/55 p-1.5 opacity-0 backdrop-blur transition group-hover:opacity-100 focus-visible:opacity-100"
            aria-label="Télécharger (SVG)"
          >
            <Download className="h-4 w-4" />
          </button>
        </>
      )}
    </figure>
  )
}

export function JobFeed({
  jobs,
  onReuse,
  onRemove,
  onClear,
}: {
  jobs: Job[]
  onReuse: (job: Job) => void
  onRemove: (id: string) => void
  onClear: () => void
}) {
  return (
    <section aria-label="Historique des générations" className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted">Historique · {jobs.length}</h2>
        <button type="button" onClick={onClear} className="text-xs text-muted hover:text-fg">
          Tout effacer
        </button>
      </div>
      {jobs.map((job) => {
        const cols = job.count === 1 ? 'grid-cols-1 max-w-md' : job.count === 2 ? 'grid-cols-2 max-w-3xl' : 'grid-cols-2 md:grid-cols-4'
        return (
          <article key={job.id} className="space-y-3">
            <header className="flex flex-wrap items-start gap-x-3 gap-y-1">
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-fg/90">{job.prompt}</p>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => onReuse(job)} className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-fg" aria-label="Réutiliser le prompt">
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onRemove(job.id)} className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-fg" aria-label="Supprimer">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex w-full flex-wrap gap-1.5 text-[11px] text-muted">
                {[job.modelName, job.ratio, ...job.tags].map((t) => (
                  <span key={t} className="rounded-md border border-white/8 px-1.5 py-0.5">
                    {t}
                  </span>
                ))}
                <span className="px-1 py-0.5">
                  {job.status === 'running' ? 'En cours…' : timeAgo(job.createdAt)} · {job.cost} crédits
                </span>
              </div>
            </header>
            <div className={`grid gap-2 ${cols}`}>
              {Array.from({ length: job.count }, (_, i) => (
                <Tile key={i} job={job} index={i} />
              ))}
            </div>
          </article>
        )
      })}
    </section>
  )
}

/* ---------- Reference upload (kept local, shown as a thumbnail) ---------- */

export function ReferencePicker({ accept, label }: { accept: string; label: string }) {
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url)
  }, [preview])

  if (preview) {
    return (
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10">
        {preview.name.match(/\.(mp4|mov|webm|mp3|wav|m4a)$/i) ? (
          <div className="grid h-full w-full place-items-center bg-ink-800 p-1 text-center text-[9px] text-muted">{preview.name}</div>
        ) : (
          <img src={preview.url} alt={`Référence : ${preview.name}`} className="h-full w-full object-cover" />
        )}
        <button type="button" onClick={() => setPreview(null)} className="absolute right-0.5 top-0.5 rounded-md bg-black/60 px-1 text-xs" aria-label="Retirer la référence">
          ×
        </button>
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-dashed border-white/15 text-muted transition-colors hover:border-white/35 hover:text-fg"
        aria-label={label}
        title={label}
      >
        <Plus className="h-5 w-5" />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) setPreview({ url: URL.createObjectURL(file), name: file.name })
          e.target.value = ''
        }}
      />
    </>
  )
}
