import { Link, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { CreditCard, LogOut, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PLANS } from '~/lib/catalog'
import { useAccount } from '~/lib/account'
import { getLedger, logout, openBillingPortal, type LedgerEntry } from '~/server/functions'

export const Route = createFileRoute('/account')({
  beforeLoad: ({ context, location }) => {
    if (!context.account.user) throw redirect({ to: '/login', search: { redirect: location.href } })
  },
  head: () => ({ meta: [{ title: 'Mon compte · Prismora' }] }),
  component: AccountPage,
})

const REASONS: Record<string, string> = {
  signup: 'Crédits de bienvenue',
  generation: 'Génération',
  script: 'Script de short',
  refund: 'Remboursement (échec)',
  purchase: 'Achat de crédits',
  subscription: 'Abonnement',
}

function AccountPage() {
  const { user, paymentsLive } = useAccount()
  const router = useRouter()
  const [ledger, setLedger] = useState<LedgerEntry[] | null>(null)
  const [portalError, setPortalError] = useState<string | null>(null)

  useEffect(() => {
    void getLedger().then((r) => setLedger(r.ok ? r.data : []))
  }, [user?.credits])

  if (!user) return null
  const plan = PLANS.find((p) => p.id === user.plan)

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">{user.name}</h1>
          <p className="text-muted">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout()
            await router.invalidate()
            await router.navigate({ to: '/' })
          }}
          className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm hover:border-white/25"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Se déconnecter
        </button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <section className="rounded-3xl border border-white/8 bg-ink-900 p-6">
          <h2 className="text-sm text-muted">Solde</h2>
          <p className="mt-2 flex items-center gap-2 font-display text-4xl font-semibold tabular-nums">
            <Sparkles className="h-6 w-6 text-accent" aria-hidden="true" />
            {user.unlimited ? 'Illimité' : user.credits}
          </p>
          {user.unlimited ? (
            <p className="mt-4 text-sm text-muted">Compte super utilisateur : vos générations ne débitent aucun crédit. Elles restent facturées par fal.ai.</p>
          ) : (
            <Link to="/pricing" className="mt-4 inline-block rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-ink-950 hover:brightness-110">
              Acheter des crédits
            </Link>
          )}
        </section>
        <section className="rounded-3xl border border-white/8 bg-ink-900 p-6">
          <h2 className="text-sm text-muted">Offre</h2>
          <p className="mt-2 font-display text-2xl font-semibold">{plan ? plan.name : 'Gratuite'}</p>
          {user.hasBilling && paymentsLive ? (
            <button
              type="button"
              onClick={async () => {
                setPortalError(null)
                const res = await openBillingPortal()
                if (res.ok) window.location.href = res.data
                else setPortalError(res.error)
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm hover:border-white/25"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              Factures et abonnement
            </button>
          ) : (
            <Link to="/pricing" className="mt-4 inline-block rounded-xl border border-white/10 px-4 py-2 text-sm hover:border-white/25">
              Voir les offres
            </Link>
          )}
          {portalError && <p className="mt-2 text-sm text-accent-soft">{portalError}</p>}
        </section>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Mouvements de crédits</h2>
        {ledger === null ? (
          <div className="shimmer mt-4 h-24 rounded-2xl" />
        ) : ledger.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Aucun mouvement pour l’instant.</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/6 rounded-2xl border border-white/8">
            {ledger.map((l) => (
              <li key={l.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <span>
                  {REASONS[l.reason] ?? l.reason}
                  <span className="ml-2 text-xs text-muted">{new Date(l.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                </span>
                <span className={`tabular-nums ${l.delta > 0 ? 'text-emerald-400' : 'text-fg/80'}`}>{l.delta > 0 ? `+${l.delta}` : l.delta === 0 ? 'offert' : l.delta}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
