import { Link, useRouterState } from '@tanstack/react-router'
import { FlaskConical, LogIn } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAccount } from '~/lib/account'
import type { JobDTO } from '~/lib/jobs'
import { JobFeed } from './studio'

export function DemoBanner() {
  const { generationLive, localModels } = useAccount()
  if (localModels) {
    return (
      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-violet/30 bg-violet/10 p-4 text-sm">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-violet" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Mode local gratuit.</strong>{' '}
          <span className="text-fg/75">De petits modèles ouverts remplacent ceux affichés. Tout le site se teste, mais la qualité et la vitesse ne sont pas celles du site en ligne.</span>
        </p>
      </div>
    )
  }
  if (generationLive) return null
  return (
    <div className="mt-4 flex items-start gap-3 rounded-2xl border border-violet/30 bg-violet/10 p-4 text-sm">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-violet" aria-hidden="true" />
      <p>
        <strong className="font-semibold">Mode démo.</strong>{' '}
        <span className="text-fg/75">La clé fal.ai n’est pas encore configurée sur le serveur : les générations sont simulées (crédits débités, aperçus de démonstration).</span>
      </p>
    </div>
  )
}

export function SignInCard({ action = 'générer' }: { action?: string }) {
  const redirect = useRouterState({ select: (s) => s.location.href })
  return (
    <div className="mx-auto mt-6 flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-white/10 bg-ink-900 p-6 text-center">
      <p className="text-fg/85">Créez un compte gratuit pour {action}. Vous recevez des crédits offerts à l’inscription.</p>
      <Link to="/login" search={{ redirect }} className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 font-semibold text-ink-950 hover:brightness-110">
        <LogIn className="h-4 w-4" aria-hidden="true" />
        Connexion / inscription
      </Link>
    </div>
  )
}

/** Page frame for every generation tool: header, demo notice, history feed, sticky composer. */
export function Workspace({
  header,
  empty,
  jobs,
  loading,
  onReuse,
  onRemove,
  composer,
}: {
  header?: ReactNode
  empty: ReactNode
  jobs: JobDTO[]
  loading: boolean
  onReuse?: (job: JobDTO) => void
  onRemove: (id: string) => void
  composer: ReactNode
}) {
  const { user } = useAccount()
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-6xl flex-col px-4">
      {header}
      <DemoBanner />
      <div className="flex-1 py-8">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="shimmer h-4 w-48 rounded" />
            <div className="shimmer aspect-square w-full max-w-md rounded-xl" />
          </div>
        ) : jobs.length === 0 ? (
          <>
            {empty}
            {!user && <SignInCard />}
          </>
        ) : (
          <JobFeed jobs={jobs} onReuse={onReuse} onRemove={onRemove} />
        )}
      </div>
      <div className="sticky bottom-0 pb-4 pt-2">{composer}</div>
    </div>
  )
}
