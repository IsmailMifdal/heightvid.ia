import { createFileRoute } from '@tanstack/react-router'
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

export const Route = createFileRoute('/mcp')({
  head: () => ({ meta: [{ title: 'Serveur MCP · Prismora' }] }),
  component: McpPage,
})

// Fictional endpoint for the mock-up.
const MCP_URL = 'https://mcp.prismora.example/mcp'

interface Client {
  id: string
  label: string
  steps: string[]
  code?: string
}

const CLIENTS: Client[] = [
  {
    id: 'claude',
    label: 'Claude',
    steps: ['Ouvrez Paramètres → Connecteurs.', 'Choisissez « Ajouter un connecteur personnalisé » et collez l’URL ci-dessous.', 'Connectez votre compte Prismora, puis demandez une image dans la conversation.'],
    code: MCP_URL,
  },
  {
    id: 'claude-code',
    label: 'Claude Code',
    steps: ['Ajoutez le serveur depuis votre terminal.', 'Lancez /mcp dans Claude Code pour vous authentifier.'],
    code: `claude mcp add --transport http prismora ${MCP_URL}`,
  },
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    steps: ['Activez le mode développeur dans les réglages des connecteurs.', 'Créez un connecteur avec l’URL du serveur.', 'Autorisez l’accès à votre compte Prismora.'],
    code: MCP_URL,
  },
  {
    id: 'cli',
    label: 'CLI',
    steps: ['Installez la CLI, puis authentifiez-vous une fois.', 'Lancez des générations depuis vos scripts.'],
    code: 'npx prismora login\nnpx prismora image "un phare sous les aurores" --ratio 3:4 --count 2',
  },
  {
    id: 'other',
    label: 'Autre',
    steps: ['Tout client compatible MCP (transport HTTP streamable) fonctionne.', 'Authentification OAuth 2.1 avec découverte automatique.'],
    code: `{\n  "mcpServers": {\n    "prismora": { "type": "http", "url": "${MCP_URL}" }\n  }\n}`,
  },
]

const TOOLS = [
  ['generate_image', 'Génère 1 à 4 images à partir d’un prompt et d’options de format.'],
  ['generate_video', 'Crée un plan vidéo, avec image de départ et mouvement de caméra.'],
  ['generate_audio', 'Voix off, musique ou bruitage.'],
  ['estimate_cost', 'Renvoie le prix en crédits avant de lancer une génération.'],
  ['jobs_wait', 'Attend la fin d’un job et renvoie les médias produits.'],
  ['balance', 'Affiche le solde de crédits du compte.'],
] as const

function CopyBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-xl border border-white/8 bg-ink-950 p-4 pr-12 text-[13px] leading-relaxed">
        <code>{code}</code>
      </pre>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code)
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1500)
          } catch {
            // Clipboard can be blocked; the code stays selectable.
          }
        }}
        className="absolute right-2 top-2 rounded-lg p-2 text-muted hover:bg-white/5 hover:text-fg"
        aria-label={copied ? 'Copié' : 'Copier'}
      >
        {copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  )
}

function McpPage() {
  const [active, setActive] = useState(CLIENTS[0].id)
  const client = CLIENTS.find((c) => c.id === active) ?? CLIENTS[0]

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <p className="mb-6 rounded-xl border border-violet/30 bg-violet/10 px-4 py-2 text-sm">
        <strong>En préparation.</strong> Le serveur MCP Prismora n’est pas encore en ligne : cette page décrit comment il fonctionnera.
      </p>
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet">Serveur MCP</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight md:text-5xl">Générez images et vidéos depuis votre assistant</h1>
      <p className="mt-4 max-w-2xl text-muted">Connectez Prismora une fois, puis demandez simplement ce que vous voulez. L’assistant choisit les outils, affiche le coût et récupère les résultats.</p>

      <div role="tablist" aria-label="Client" className="scrollbar-none mt-10 flex gap-1 overflow-x-auto border-b border-white/8">
        {CLIENTS.map((c) => (
          <button
            key={c.id}
            role="tab"
            type="button"
            id={`tab-${c.id}`}
            aria-selected={c.id === active}
            aria-controls="mcp-panel"
            onClick={() => setActive(c.id)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm transition-colors ${c.id === active ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg'}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div id="mcp-panel" role="tabpanel" aria-labelledby={`tab-${client.id}`} className="grid gap-8 py-8 md:grid-cols-[1fr_1.2fr]">
        <ol className="space-y-4">
          {client.steps.map((s, i) => (
            <li key={s} className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/8 text-sm font-medium">{i + 1}</span>
              <span className="pt-0.5 text-fg/85">{s}</span>
            </li>
          ))}
        </ol>
        {client.code && <CopyBlock code={client.code} />}
      </div>

      <h2 className="mt-8 font-display text-2xl font-semibold">Outils exposés</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {TOOLS.map(([name, desc]) => (
          <div key={name} className="rounded-2xl border border-white/8 bg-ink-900 p-4">
            <code className="text-sm text-violet">{name}</code>
            <p className="mt-1 text-sm text-muted">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
