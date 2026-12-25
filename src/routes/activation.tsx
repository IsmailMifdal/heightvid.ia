import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { inputClass } from '~/components/ToolLayout'
import { useAccount } from '~/lib/account'
import { activateSuperuser } from '~/server/functions'

/** Not linked from the site: the owner opens it to redeem the one-time super user code. */
export const Route = createFileRoute('/activation')({
  beforeLoad: ({ context, location }) => {
    if (!context.account.user) throw redirect({ to: '/login', search: { redirect: location.href } })
  },
  head: () => ({ meta: [{ title: 'Activation · Prismora' }, { name: 'robots', content: 'noindex' }] }),
  component: ActivationPage,
})

function ActivationPage() {
  const { user, refresh } = useAccount()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!user) return null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await activateSuperuser({ data: { code } })
      if (res.ok) await refresh()
      else setError(res.error)
    } catch {
      setError('Connexion au serveur impossible. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid min-h-[60vh] max-w-md place-items-center px-4 py-12">
      <div className="w-full">
        <h1 className="font-display text-3xl font-semibold">Activation</h1>
        {user.unlimited ? (
          <>
            <p role="status" className="mt-3 text-fg/85">
              Votre compte est super utilisateur : vos générations ne débitent aucun crédit. Elles restent facturées par fal.ai.
            </p>
            <Link to="/studios/shorts" className="mt-6 inline-block rounded-xl bg-accent px-4 py-2 font-semibold text-ink-950 hover:brightness-110">
              Ouvrir le Studio Shorts
            </Link>
          </>
        ) : (
          <form onSubmit={submit} className="mt-3 space-y-4">
            <p className="text-sm text-muted">
              Le code sera appliqué au compte <strong className="font-medium text-fg">{user.email}</strong>. Il ne fonctionne qu’une fois.
            </p>
            <label className="block space-y-1.5">
              <span className="text-sm">Code</span>
              <input value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="off" spellCheck={false} className={inputClass} />
            </label>
            {error && (
              <p role="alert" className="text-sm text-accent-soft">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-accent py-2.5 font-semibold text-ink-950 hover:brightness-110 disabled:opacity-70">
              Activer
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
