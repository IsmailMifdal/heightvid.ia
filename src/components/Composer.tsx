import { Link, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'
import { GenerateButton } from './studio'

export interface ComposerError {
  message: string
  code?: 'auth' | 'credits'
}

/** Inline error with the right follow-up link (log in, buy credits). */
export function ErrorLine({ error, id }: { error: ComposerError; id?: string }) {
  const redirect = useRouterState({ select: (s) => s.location.href })
  return (
    <p id={id} role="alert" className="mt-2 text-sm text-accent-soft">
      {error.message}{' '}
      {error.code === 'auth' && (
        <Link to="/login" search={{ redirect }} className="underline underline-offset-2 hover:text-fg">
          Se connecter
        </Link>
      )}
      {error.code === 'credits' && (
        <Link to="/pricing" className="underline underline-offset-2 hover:text-fg">
          Acheter des crédits
        </Link>
      )}
    </p>
  )
}

/**
 * Bottom prompt bar shared by the generation workspaces.
 * Submits on the button or Ctrl/Cmd+Enter.
 */
export function Composer({
  prompt,
  onPromptChange,
  placeholder,
  leading,
  settings,
  cost,
  busy,
  error,
  onSubmit,
  maxLength = 2000,
}: {
  prompt: string
  onPromptChange: (v: string) => void
  placeholder: string
  leading?: ReactNode
  settings: ReactNode
  cost: number | null
  busy?: boolean
  error: ComposerError | null
  onSubmit: () => void
  maxLength?: number
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Grow the textarea with its content, up to a cap.
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }, [prompt])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!busy) onSubmit()
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-white/10 bg-ink-900/95 p-3 shadow-2xl shadow-black/50 backdrop-blur-md">
      <div className="flex gap-3">
        {leading}
        <label className="min-w-0 flex-1">
          <span className="sr-only">Prompt</span>
          <textarea
            ref={textareaRef}
            value={prompt}
            maxLength={maxLength}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                if (!busy) onSubmit()
              }
            }}
            rows={2}
            placeholder={placeholder}
            className="w-full resize-none bg-transparent py-1 text-[15px] leading-relaxed placeholder:text-muted/70 focus:outline-none"
            aria-describedby={error ? 'composer-error' : undefined}
          />
        </label>
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <div className="flex flex-1 flex-wrap items-center gap-2">{settings}</div>
        <GenerateButton cost={cost} busy={busy} />
      </div>
      {error && <ErrorLine error={error} id="composer-error" />}
    </form>
  )
}
