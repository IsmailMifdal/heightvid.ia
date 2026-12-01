import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { inputClass } from '~/components/ToolLayout'
import { SIGNUP_CREDITS } from '~/lib/catalog'
import { login, signup } from '~/server/functions'

/** Only same-site paths are allowed as a post-login destination. */
const safeRedirect = (value: unknown) => (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/ai/image')

export const Route = createFileRoute('/login')({
  validateSearch: (s: Record<string, unknown>): { redirect?: string; mode?: 'signup' } => ({
    redirect: typeof s.redirect === 'string' ? s.redirect : undefined,
    mode: s.mode === 'signup' ? 'signup' : undefined,
  }),
  beforeLoad: ({ context, search }) => {
    if (context.account.user) throw redirect({ href: safeRedirect(search.redirect) })
  },
  head: () => ({ meta: [{ title: 'Connexion · Prismora' }] }),
  component: LoginPage,
})

function LoginPage() {
  const search = Route.useSearch()
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'signup'>(search.mode ?? 'login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = mode === 'login' ? await login({ data: { email, password } }) : await signup({ data: { email, name, password } })
      if (!res.ok) return setError(res.error)
      await router.invalidate()
      await router.navigate({ href: safeRedirect(search.redirect) })
    } catch {
      setError('Connexion au serveur impossible. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid min-h-[calc(100dvh-3.5rem)] max-w-md place-items-center px-4 py-12">
      <div className="w-full">
        <h1 className="text-center font-display text-3xl font-semibold">{mode === 'login' ? 'Bon retour' : 'Créer un compte'}</h1>
        <p className="mt-2 text-center text-sm text-muted">
          {mode === 'login' ? 'Connectez-vous pour retrouver vos crédits et vos créations.' : `${SIGNUP_CREDITS} crédits offerts à l’inscription.`}
        </p>
        <div role="tablist" aria-label="Connexion ou inscription" className="mt-8 grid grid-cols-2 rounded-xl border border-white/8 bg-white/4 p-0.5">
          {(['login', 'signup'] as const).map((m) => (
            <button key={m} role="tab" type="button" aria-selected={mode === m} onClick={() => (setMode(m), setError(null))} className={`rounded-[10px] py-2 text-sm ${mode === m ? 'bg-white/12' : 'text-muted hover:text-fg'}`}>
              {m === 'login' ? 'Connexion' : 'Inscription'}
            </button>
          ))}
        </div>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <label className="block space-y-1.5">
              <span className="text-sm">Nom</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} autoComplete="name" className={inputClass} />
            </label>
          )}
          <label className="block space-y-1.5">
            <span className="text-sm">E-mail</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className={inputClass} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm">Mot de passe</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'signup' ? 8 : 1}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className={inputClass}
            />
            {mode === 'signup' && <span className="text-xs text-muted">8 caractères minimum.</span>}
          </label>
          {error && (
            <p role="alert" className="text-sm text-accent-soft">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-2.5 font-semibold text-ink-950 hover:brightness-110 disabled:opacity-70">
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
          </button>
        </form>
      </div>
    </div>
  )
}
