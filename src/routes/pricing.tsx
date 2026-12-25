import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { Check, Loader2, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CREDIT_PACKS, PLANS, YEARLY_DISCOUNT, formatEuros, type PlanId } from '~/lib/catalog'
import { useAccount } from '~/lib/account'
import { confirmCheckout, startCheckout } from '~/server/functions'

export const Route = createFileRoute('/pricing')({
  validateSearch: (s: Record<string, unknown>): { checkout?: string } => ({
    checkout: typeof s.checkout === 'string' ? s.checkout : undefined,
  }),
  head: () => ({ meta: [{ title: 'Tarifs · Prismora' }] }),
  component: PricingPage,
})

type Item = { type: 'pack'; id: string } | { type: 'plan'; id: PlanId; yearly: boolean }

function PricingPage() {
  const { user, paymentsLive } = useAccount()
  const { checkout } = Route.useSearch()
  const navigate = Route.useNavigate()
  const router = useRouter()
  const [yearly, setYearly] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const confirmed = useRef<string | null>(null)

  // Back from Stripe Checkout: verify the session server-side and credit the account.
  useEffect(() => {
    if (!checkout || confirmed.current === checkout) return
    confirmed.current = checkout
    if (checkout === 'cancel') {
      setNotice({ tone: 'error', text: 'Paiement annulé. Aucun montant n’a été débité.' })
      void navigate({ search: {}, replace: true })
      return
    }
    if (!user) return
    void confirmCheckout({ data: { sessionId: checkout } }).then(async (res) => {
      if (res.ok) {
        setNotice({ tone: 'ok', text: res.data > 0 ? `Paiement reçu : ${res.data} crédits ajoutés à votre compte.` : 'Paiement déjà pris en compte.' })
        await router.invalidate()
      } else {
        setNotice({ tone: 'error', text: res.error })
      }
      void navigate({ search: {}, replace: true })
    })
  }, [checkout, user, navigate, router])

  const buy = async (item: Item, key: string) => {
    if (!user) return void navigate({ to: '/login', search: { redirect: '/pricing' } })
    setPending(key)
    setNotice(null)
    const res = await startCheckout({ data: item })
    if (res.ok) window.location.href = res.data
    else {
      setNotice({ tone: 'error', text: res.error })
      setPending(null)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="text-center">
        <h1 className="font-display text-4xl font-semibold uppercase tracking-tight md:text-5xl">Des crédits pour créer</h1>
        <p className="mt-3 text-muted">Chaque génération coûte des crédits selon le modèle et les réglages. Le prix s’affiche toujours avant l’envoi, et un échec est remboursé.</p>
        {!paymentsLive && <p className="mx-auto mt-4 max-w-xl rounded-xl border border-violet/30 bg-violet/10 px-4 py-2 text-sm">Le paiement en ligne sera disponible prochainement.</p>}
        {notice && (
          <p role="status" className={`mx-auto mt-4 max-w-xl rounded-xl px-4 py-2 text-sm ${notice.tone === 'ok' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-accent/10 text-accent-soft'}`}>
            {notice.text}
          </p>
        )}
        <div role="radiogroup" aria-label="Facturation" className="mx-auto mt-6 inline-flex rounded-xl border border-white/8 bg-white/4 p-0.5">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              role="radio"
              aria-checked={yearly === value}
              onClick={() => setYearly(value)}
              className={`rounded-[10px] px-4 py-1.5 text-sm ${yearly === value ? 'bg-white/12' : 'text-muted hover:text-fg'}`}
            >
              {value ? `Annuel · -${YEARLY_DISCOUNT * 100} %` : 'Mensuel'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <article className="flex flex-col rounded-3xl border border-white/8 bg-ink-900 p-6">
          <h2 className="font-display text-xl font-semibold">Gratuit</h2>
          <p className="mt-3">
            <span className="font-display text-4xl font-semibold">0 €</span>
          </p>
          <p className="mt-1 text-sm text-muted">Crédits de bienvenue à l’inscription</p>
          <ul className="mt-6 flex-1 space-y-2 text-sm">
            {['Tous les outils', 'Historique de vos créations', 'Achat de crédits à l’unité'].map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                {f}
              </li>
            ))}
          </ul>
          <Link to={user ? '/ai/image' : '/login'} search={user ? undefined : { mode: 'signup' }} className="mt-6 rounded-xl bg-white/8 py-2.5 text-center font-medium hover:bg-white/12">
            {user ? 'Commencer à créer' : 'Créer un compte'}
          </Link>
        </article>
        {PLANS.map((p, i) => {
          const monthly = yearly ? Math.round(p.monthlyCents * (1 - YEARLY_DISCOUNT)) : p.monthlyCents
          const key = `plan-${p.id}`
          const current = user?.plan === p.id
          return (
            <article key={p.id} className={`flex flex-col rounded-3xl border p-6 ${i === 0 ? 'border-accent/50 bg-accent/5' : 'border-white/8 bg-ink-900'}`}>
              {i === 0 && <span className="mb-3 w-fit rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-ink-950">Le plus choisi</span>}
              <h2 className="font-display text-xl font-semibold">{p.name}</h2>
              <p className="mt-3">
                <span className="font-display text-4xl font-semibold">{formatEuros(monthly)}</span>
                <span className="text-muted"> / mois</span>
              </p>
              <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {p.credits} crédits par mois{yearly ? ` · facturé ${formatEuros(monthly * 12)} par an` : ''}
              </p>
              <ul className="mt-6 flex-1 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    {f}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={!paymentsLive || pending !== null || current}
                onClick={() => buy({ type: 'plan', id: p.id, yearly }, key)}
                className={`mt-6 flex items-center justify-center gap-2 rounded-xl py-2.5 font-medium disabled:opacity-60 ${i === 0 ? 'bg-accent text-ink-950' : 'bg-white/8 hover:bg-white/12'}`}
              >
                {pending === key && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {current ? 'Votre offre actuelle' : 'S’abonner'}
              </button>
            </article>
          )
        })}
      </div>

      <section className="mt-16 rounded-3xl border border-white/8 bg-ink-900 p-6 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">Packs de crédits</h2>
            <p className="mt-1 text-sm text-muted">Paiement unique, crédits sans date d’expiration.</p>
          </div>
          {user && (
            <p className="flex items-center gap-1.5 text-lg tabular-nums">
              <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" /> Solde : {user.unlimited ? 'illimité' : user.credits}
            </p>
          )}
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {CREDIT_PACKS.map((pack) => (
            <button
              key={pack.id}
              type="button"
              disabled={!paymentsLive || pending !== null}
              onClick={() => buy({ type: 'pack', id: pack.id }, pack.id)}
              className="flex items-center justify-between rounded-2xl border border-white/8 px-4 py-4 text-left hover:border-accent/50 disabled:opacity-60"
            >
              <span>
                <span className="block font-display text-2xl font-semibold">{pack.credits}</span>
                <span className="text-sm text-muted">crédits</span>
              </span>
              <span className="flex items-center gap-2 font-medium">
                {pending === pack.id && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {formatEuros(pack.priceCents)}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
