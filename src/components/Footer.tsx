import { AppLink } from './AppLink'
import { Logo } from './Logo'

const COLUMNS = [
  { title: 'Créer', links: [['Image', '/ai/image'], ['Vidéo', '/ai/video'], ['Audio', '/audio'], ['Upscale', '/upscale']] },
  { title: 'Studios', links: [['Tous les studios', '/studios'], ['Studio Pub', '/studios'], ['Studio Shorts', '/studios'], ['Salle de montage', '/editing-room']] },
  { title: 'Intégrations', links: [['Serveur MCP', '/mcp'], ['Plugin Figma', '/plugins/figma'], ['Plugin Blender', '/plugins/blender'], ['CLI', '/mcp']] },
  { title: 'Ressources', links: [['Académie', '/academy'], ['Blog', '/blog'], ['Concours', '/contests'], ['Tarifs', '/pricing']] },
] as const

export function Footer() {
  return (
    <footer className="border-t border-white/6 bg-ink-950">
      <div className="mx-auto grid max-w-[1600px] gap-10 px-4 py-12 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div>
          <div className="flex items-center gap-2 font-display text-lg font-semibold">
            <Logo />
            Prismora
          </div>
          <p className="mt-3 max-w-xs text-sm text-muted">
            Maquette d’une suite créative IA. Les visuels sont générés localement, aucune requête n’est envoyée à un modèle.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">{col.title}</h2>
            <ul className="mt-3 space-y-2">
              {col.links.map(([label, href]) => (
                <li key={label}>
                  <AppLink href={href} className="text-sm text-fg/80 hover:text-fg">
                    {label}
                  </AppLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/6 py-5 text-center text-xs text-muted">© 2026 Prismora · Projet de démonstration</div>
    </footer>
  )
}
