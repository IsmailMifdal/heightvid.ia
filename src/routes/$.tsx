import { Link, createFileRoute } from '@tanstack/react-router'
import { Art } from '~/components/Art'

export const Route = createFileRoute('/$')({
  head: () => ({ meta: [{ title: 'Bientôt disponible · Prismora' }] }),
  component: ComingSoon,
})

function ComingSoon() {
  const { _splat } = Route.useParams()
  return (
    <div className="mx-auto grid min-h-[70vh] max-w-xl place-items-center px-4 py-16 text-center">
      <div>
        <div className="mx-auto h-40 w-40 overflow-hidden rounded-3xl">
          <Art seed={`soon-${_splat}`} animated className="h-full w-full" />
        </div>
        <p className="mt-6 font-mono text-sm text-muted">/{_splat}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">Bientôt disponible</h1>
        <p className="mt-3 text-muted">Cette section fait partie de la carte du site mais n’est pas encore construite dans la maquette.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link to="/" className="rounded-xl border border-white/12 px-4 py-2 text-sm hover:border-white/25">
            Accueil
          </Link>
          <Link to="/ai/image" className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-ink-950">
            Créer une image
          </Link>
        </div>
      </div>
    </div>
  )
}
