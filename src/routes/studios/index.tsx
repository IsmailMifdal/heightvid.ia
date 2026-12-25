import { createFileRoute } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { AppLink } from '~/components/AppLink'
import { Art } from '~/components/Art'
import { STUDIOS } from '~/lib/catalog'

export const Route = createFileRoute('/studios/')({
  head: () => ({ meta: [{ title: 'Studios · Prismora' }] }),
  component: StudiosPage,
})

function StudiosPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-12">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Studios</p>
      <h1 className="mt-2 max-w-3xl font-display text-4xl font-semibold uppercase tracking-tight md:text-5xl">Des ateliers prêts à l’emploi</h1>
      <p className="mt-4 max-w-2xl text-muted">Chaque studio enchaîne plusieurs générations dans un parcours guidé et vous livre un résultat fini. Le Studio Shorts est ouvert, les autres arrivent.</p>
      <AppLink href="/studios/shorts" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-ink-950">
        Créer un short <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </AppLink>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STUDIOS.map((s) => (
          <article id={s.slug} key={s.slug} className="group scroll-mt-20 overflow-hidden rounded-2xl border border-white/6 bg-ink-900">
            <Art seed={s.seed} animated className="aspect-[4/3] w-full" />
            <div className="p-5">
              <h2 className="font-display text-lg font-semibold">{s.name}</h2>
              <p className="mt-1 text-sm text-muted">{s.desc}</p>
              {s.href ? (
                <AppLink href={s.href} className="mt-4 inline-flex items-center gap-1 text-sm text-accent hover:underline">
                  Ouvrir <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </AppLink>
              ) : (
                <span className="mt-4 inline-block rounded-md bg-white/6 px-2 py-0.5 text-xs text-muted">Bientôt</span>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
