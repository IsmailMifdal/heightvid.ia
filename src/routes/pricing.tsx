import { createFileRoute } from '@tanstack/react-router'
import { Check, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useCredits } from '~/lib/credits'

export const Route = createFileRoute('/pricing')({
  head: () => ({ meta: [{ title: 'Tarifs · Prismora' }] }),
  component: PricingPage,
})

const PLANS = [
  { name: 'Découverte', monthly: 0, credits: 50, features: ['Modèles d’image rapides', 'Filigrane', 'Historique 7 jours'] },
  { name: 'Créateur', monthly: 19, credits: 800, featured: true, features: ['Tous les modèles image et vidéo', 'Sans filigrane', 'Studios Pub et Shorts', 'Accès MCP'] },
  { name: 'Studio', monthly: 59, credits: 3000, features: ['Tout Créateur', 'Générations en parallèle', 'Tous les studios', 'Espace d’équipe'] },
]

const PACKS = [100, 500, 2000]

function PricingPage() {
  const { balance, add } = useCredits()
  const [yearly, setYearly] = useState(true)

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="text-center">
        <h1 className="font-display text-4xl font-semibold uppercase tracking-tight md:text-5xl">Des crédits pour créer</h1>
        <p className="mt-3 text-muted">Chaque génération coûte des crédits selon le modèle et les réglages. Le prix s’affiche toujours avant l’envoi.</p>
        <div role="radiogroup" aria-label="Facturation" className="mx-auto mt-6 inline-flex rounded-xl border border-white/8 bg-white/4 p-0.5">
          {[
            [false, 'Mensuel'],
            [true, 'Annuel · -30 %'],
          ].map(([value, label]) => (
            <button
              key={String(value)}
              type="button"
              role="radio"
              aria-checked={yearly === value}
              onClick={() => setYearly(value as boolean)}
              className={`rounded-[10px] px-4 py-1.5 text-sm ${yearly === value ? 'bg-white/12' : 'text-muted hover:text-fg'}`}
            >
              {label as string}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => {
          const price = yearly ? Math.round(p.monthly * 0.7) : p.monthly
          return (
            <article key={p.name} className={`flex flex-col rounded-3xl border p-6 ${p.featured ? 'border-accent/50 bg-accent/5' : 'border-white/8 bg-ink-900'}`}>
              {p.featured && <span className="mb-3 w-fit rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-ink-950">Le plus choisi</span>}
              <h2 className="font-display text-xl font-semibold">{p.name}</h2>
              <p className="mt-3">
                <span className="font-display text-4xl font-semibold">{price} €</span>
                <span className="text-muted"> / mois</span>
              </p>
              <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> {p.credits} crédits par mois
              </p>
              <ul className="mt-6 flex-1 space-y-2">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    {f}
                  </li>
                ))}
              </ul>
              <button type="button" className={`mt-6 rounded-xl py-2.5 font-medium ${p.featured ? 'bg-accent text-ink-950' : 'bg-white/8 hover:bg-white/12'}`}>
                {p.monthly === 0 ? 'Commencer' : 'Choisir'}
              </button>
            </article>
          )
        })}
      </div>

      <section className="mt-16 rounded-3xl border border-white/8 bg-ink-900 p-6 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">Recharger (démo)</h2>
            <p className="mt-1 text-sm text-muted">Aucun paiement : ces boutons ajoutent des crédits fictifs pour tester les espaces de génération.</p>
          </div>
          <p className="flex items-center gap-1.5 text-lg tabular-nums">
            <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" /> Solde : {balance}
          </p>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {PACKS.map((n) => (
            <button key={n} type="button" onClick={() => add(n)} className="rounded-2xl border border-white/8 px-4 py-4 text-left hover:border-accent/50">
              <span className="block font-display text-2xl font-semibold">+{n}</span>
              <span className="text-sm text-muted">crédits</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
