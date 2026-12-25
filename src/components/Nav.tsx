import { Link, useRouterState } from '@tanstack/react-router'
import { ChevronDown, LogIn, Menu, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAccount } from '~/lib/account'
import { AppLink } from './AppLink'
import { Logo } from './Logo'

interface NavItem {
  label: string
  href: string
  children?: { label: string; href: string; hint?: string }[]
  badge?: string
}

const NAV: NavItem[] = [
  { label: 'Accueil', href: '/' },
  {
    label: 'Image',
    href: '/ai/image',
    children: [
      { label: 'Créer une image', href: '/ai/image', hint: 'Texte vers image' },
      { label: 'Éditer une image', href: '/image/edit', hint: 'Retouche guidée par prompt' },
      { label: 'Personnage', href: '/image/character', hint: 'Un visage cohérent partout' },
      { label: 'Inpaint', href: '/image/inpaint', hint: 'Repeindre une zone' },
      { label: 'Upscale', href: '/upscale', hint: 'Agrandir ×2 ou ×4' },
      { label: 'Relight', href: '/apps/relight', hint: 'Changer l’éclairage' },
      { label: 'Détourage', href: '/image/remove-bg', hint: 'Supprimer l’arrière-plan' },
    ],
  },
  {
    label: 'Vidéo',
    href: '/ai/video',
    children: [
      { label: 'Créer une vidéo', href: '/ai/video', hint: 'Texte ou image vers vidéo' },
      { label: 'Recadrer', href: '/ai/video/reframe', hint: 'Passer du 16:9 au 9:16' },
    ],
  },
  { label: 'Audio', href: '/audio' },
  {
    label: 'Studios',
    href: '/studios',
    children: [
      { label: 'Studio Shorts', href: '/studios/shorts', hint: 'D’une idée au short vertical fini' },
      { label: 'Tous les studios', href: '/studios', hint: 'Ceux qui arrivent' },
    ],
  },
  { label: 'MCP', href: '/mcp', badge: 'Bientôt' },
]

function Dropdown({ item, pathname }: { item: NavItem; pathname: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const active = pathname.startsWith(item.href)

  useEffect(() => setOpen(false), [pathname])

  return (
    <div
      ref={ref}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={(e) => {
        if (!ref.current?.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1 rounded-lg px-3 py-2 text-sm transition-colors hover:text-fg ${active ? 'text-fg' : 'text-muted'}`}
      >
        {item.label}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 pt-2">
          <div className="w-64 rounded-2xl border border-white/8 bg-ink-900/95 p-2 shadow-2xl shadow-black/50 backdrop-blur">
            {item.children!.map((c) => (
              <AppLink key={c.href} href={c.href} className="block rounded-xl px-3 py-2 hover:bg-white/5">
                <span className="block text-sm text-fg">{c.label}</span>
                {c.hint && <span className="block text-xs text-muted">{c.hint}</span>}
              </AppLink>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function Nav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { user } = useAccount()
  const initials = user ? user.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase() : ''
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => setMobileOpen(false), [pathname])

  const linkClass = (href: string) => {
    const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
    return `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-colors hover:text-fg ${active ? 'text-fg' : 'text-muted'}`
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/6 bg-ink-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-2 px-4">
        <Link to="/" className="mr-2 flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
          <Logo />
          Prismora
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center lg:flex">
          {NAV.map((item) =>
            item.children ? (
              <Dropdown key={item.href} item={item} pathname={pathname} />
            ) : (
              <AppLink key={item.href} href={item.href} className={linkClass(item.href)}>
                {item.label}
                {item.badge && (
                  <span className="rounded-md bg-violet/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-violet">
                    {item.badge}
                  </span>
                )}
              </AppLink>
            ),
          )}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <Link to="/pricing" className="hidden rounded-lg bg-white/6 px-3 py-1.5 text-sm font-medium hover:bg-white/10 sm:block">
            Tarifs
          </Link>
          {user ? (
            <>
              <Link
                to="/account"
                className="flex items-center gap-1.5 rounded-lg border border-white/8 px-2.5 py-1.5 text-sm tabular-nums hover:border-white/20"
                title="Crédits disponibles"
              >
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                <span aria-label={user.unlimited ? 'Crédits illimités' : `${user.credits} crédits`}>{user.unlimited ? '∞' : user.credits}</span>
              </Link>
              <Link
                to="/account"
                className="ml-1 grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-accent to-violet text-xs font-semibold text-ink-950"
                aria-label={`Mon compte (${user.name})`}
                title={user.email}
              >
                {initials}
              </Link>
            </>
          ) : (
            <Link to="/login" search={{ redirect: pathname }} className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-ink-950 hover:brightness-110">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Connexion
            </Link>
          )}
          <button
            type="button"
            className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-fg lg:hidden"
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav aria-label="Navigation mobile" className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-white/6 px-4 pb-6 pt-2 lg:hidden">
          {NAV.map((item) => (
            <div key={item.href} className="border-b border-white/5 py-2">
              <AppLink href={item.href} className="block py-1.5 text-base font-medium">
                {item.label}
              </AppLink>
              {item.children && (
                <div className="grid grid-cols-2 gap-1 pb-1">
                  {item.children.slice(1).map((c) => (
                    <AppLink key={c.href} href={c.href} className="rounded-lg py-1 text-sm text-muted hover:text-fg">
                      {c.label}
                    </AppLink>
                  ))}
                </div>
              )}
            </div>
          ))}
          <Link to={user ? '/account' : '/login'} className="mt-4 block rounded-xl bg-accent py-2.5 text-center font-medium text-ink-950">
            {user ? 'Mon compte' : 'Connexion / inscription'}
          </Link>
          <Link to="/pricing" className="mt-2 block rounded-xl border border-white/10 py-2.5 text-center font-medium">
            Tarifs
          </Link>
        </nav>
      )}
    </header>
  )
}
