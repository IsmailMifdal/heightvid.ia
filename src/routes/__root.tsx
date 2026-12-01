/// <reference types="vite/client" />
import { HeadContent, Outlet, Scripts, createRootRoute, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Footer } from '~/components/Footer'
import { Nav } from '~/components/Nav'
import { getAccount } from '~/server/functions'
import appCss from '~/styles.css?url'

export const Route = createRootRoute({
  // Session + balance, available to every route through context; router.invalidate() reloads it.
  beforeLoad: async () => ({ account: await getAccount() }),
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      // Zoom stays allowed, unlike the analysed site (maximum-scale=1 hurts accessibility).
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { name: 'theme-color', content: '#0f1113' },
      { title: 'Prismora · Suite créative IA' },
      { name: 'description', content: 'Générez images, vidéos et audio, puis assemblez-les dans des studios métier.' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootLayout() {
  // Generation pages are full-height workspaces and skip the footer.
  const isWorkspace = useRouterState({ select: (s) => s.location.pathname.startsWith('/ai/') })
  return (
    <>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-ink-950">
        Aller au contenu
      </a>
      <Nav />
      <main id="contenu">
        <Outlet />
      </main>
      {!isWorkspace && <Footer />}
    </>
  )
}
