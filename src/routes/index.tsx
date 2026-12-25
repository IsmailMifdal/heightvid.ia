import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { ArrowRight, AudioLines, Bot, Crop, Film, ImageIcon, Maximize2, Scissors, Sparkles, Sun, UserRound } from 'lucide-react'
import { useState } from 'react'
import { AppLink } from '~/components/AppLink'
import { Art } from '~/components/Art'
import { IMAGE_MODELS, STUDIOS, VIDEO_MODELS } from '~/lib/catalog'

export const Route = createFileRoute('/')({
  component: Home,
})

const TOOLS = [
  { title: 'Image', desc: 'Du texte à l’image en quelques secondes', href: '/ai/image', icon: ImageIcon },
  { title: 'Vidéo', desc: 'Plans animés avec mouvements de caméra', href: '/ai/video', icon: Film },
  { title: 'Audio', desc: 'Voix, musique et bruitages', href: '/audio', icon: AudioLines },
  { title: 'Upscale', desc: 'Agrandir jusqu’en 4K', href: '/upscale', icon: Maximize2 },
  { title: 'Relight', desc: 'Réécrire la lumière d’une photo', href: '/apps/relight', icon: Sun },
  { title: 'Recadrage', desc: 'Adapter une vidéo à chaque réseau', href: '/ai/video/reframe', icon: Crop },
] as const

const DROPS = [
  ...IMAGE_MODELS.filter((m) => m.isNew).map((m) => ({ name: m.name, kind: 'Image', desc: m.tagline, href: '/ai/image' })),
  ...VIDEO_MODELS.filter((m) => m.isNew).map((m) => ({ name: m.name, kind: 'Vidéo', desc: m.tagline, href: '/ai/video' })),
  { name: 'Voix off', kind: 'Audio', desc: 'ElevenLabs Multilingual v2, plus de 25 langues', href: '/audio' },
  { name: 'Détourage', kind: 'Outil', desc: 'Un PNG transparent en un clic', href: '/image/remove-bg' },
]

function SectionTitle({ eyebrow, title, action }: { eyebrow: string; title: string; action?: { label: string; href: string } }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
        <h2 className="mt-2 font-display text-2xl font-semibold uppercase tracking-tight md:text-3xl">{title}</h2>
      </div>
      {action && (
        <AppLink href={action.href} className="hidden shrink-0 items-center gap-1 text-sm text-muted hover:text-fg sm:flex">
          {action.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </AppLink>
      )}
    </div>
  )
}

function Home() {
  const navigate = useNavigate()
  const [prompt, setPrompt] = useState('')

  return (
    <div className="mx-auto max-w-[1600px] px-4">
      {/* Hero */}
      <section className="relative mt-4 overflow-hidden rounded-3xl border border-white/6">
        <Art seed="prismora-hero-7" animated className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/50 to-transparent" />
        <div className="relative flex min-h-[480px] flex-col justify-end p-6 md:min-h-[560px] md:p-12">
          <span className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3 py-1 text-xs backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> Nouveau : Nano Banana 2 et Seedance 1.5 Pro
          </span>
          <h1 className="max-w-4xl font-display text-4xl font-semibold uppercase leading-[0.95] tracking-tight md:text-7xl">
            Imaginez.
            <br />
            Générez. Montez.
          </h1>
          <p className="mt-4 max-w-xl text-base text-fg/80 md:text-lg">Images, vidéos et audio dans un seul espace, puis des studios pour en faire des publicités, des shorts ou des séries.</p>
          <form
            className="mt-8 flex max-w-2xl gap-2 rounded-2xl border border-white/12 bg-ink-950/70 p-2 backdrop-blur-md"
            onSubmit={(e) => {
              e.preventDefault()
              navigate({ to: '/ai/image', search: { prompt: prompt.trim() || undefined } })
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">Décrivez une image</span>
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Un phare sous les aurores boréales, style photo argentique…"
                className="h-11 w-full bg-transparent px-3 placeholder:text-muted/80 focus:outline-none"
              />
            </label>
            <button type="submit" className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-accent px-4 font-semibold text-ink-950 hover:brightness-110">
              Créer <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </section>

      {/* Tools */}
      <section className="mt-16" aria-labelledby="outils">
        <h2 id="outils" className="sr-only">
          Outils
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {TOOLS.map((t) => (
            <AppLink key={t.title} href={t.href} className="group overflow-hidden rounded-2xl border border-white/6 bg-ink-900 transition-colors hover:border-white/15">
              <div className="relative aspect-[4/3] overflow-hidden">
                <Art seed={`tool-${t.title}`} animated className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute left-3 top-3 grid h-8 w-8 place-items-center rounded-lg bg-black/45 backdrop-blur">
                  <t.icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className="p-3">
                <h3 className="font-medium">{t.title}</h3>
                <p className="mt-0.5 text-xs text-muted">{t.desc}</p>
              </div>
            </AppLink>
          ))}
        </div>
      </section>

      {/* New drops */}
      <section className="mt-20">
        <SectionTitle eyebrow="Nouveautés" title="Les dernières sorties" />
        <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
          {DROPS.map((d) => (
            <AppLink key={d.name} href={d.href} className="group relative w-72 shrink-0 snap-start overflow-hidden rounded-2xl border border-white/6 md:w-96">
              <Art seed={`drop-${d.name}`} animated className="aspect-[16/10] w-full" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4">
                <span className="text-[11px] font-medium uppercase tracking-widest text-accent">{d.kind}</span>
                <h3 className="font-display text-xl font-semibold">{d.name}</h3>
                <p className="text-sm text-fg/70">{d.desc}</p>
              </div>
            </AppLink>
          ))}
        </div>
      </section>

      {/* Studios */}
      <section className="mt-20">
        <SectionTitle eyebrow="Studios" title="Un atelier par métier" action={{ label: 'Tous les studios', href: '/studios' }} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STUDIOS.slice(0, 4).map((s) => (
            <AppLink key={s.slug} href={s.href ?? '/studios'} className="group overflow-hidden rounded-2xl border border-white/6 bg-ink-900 hover:border-white/15">
              <Art seed={s.seed} animated className="aspect-[4/5] w-full" />
              <div className="p-4">
                <h3 className="font-medium">
                  {s.name}
                  {!s.href && <span className="ml-2 rounded-md bg-white/6 px-1.5 py-0.5 text-[11px] font-normal text-muted">Bientôt</span>}
                </h3>
                <p className="mt-1 text-sm text-muted">{s.desc}</p>
              </div>
            </AppLink>
          ))}
        </div>
      </section>

      {/* Agents / MCP */}
      <section className="mt-20 grid items-center gap-8 overflow-hidden rounded-3xl border border-white/6 bg-ink-900 p-6 md:grid-cols-2 md:p-12">
        <div>
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-violet">
            <Bot className="h-4 w-4" aria-hidden="true" /> Agents
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold uppercase tracking-tight md:text-4xl">Bientôt : Prismora dans votre assistant</h2>
          <p className="mt-4 text-muted">
            Un serveur MCP est en préparation pour exposer la génération d’images, de vidéos et d’audio à n’importe quel assistant compatible. Demandez un storyboard ou un clip : l’agent enchaînera les outils pour vous.
          </p>
          <Link to="/mcp" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 font-medium text-ink-950 hover:bg-white/90">
            En savoir plus <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <pre className="overflow-x-auto rounded-2xl border border-white/8 bg-ink-950 p-5 text-[13px] leading-relaxed text-fg/85">
          <code>
            <span className="text-muted"># Vous</span>
            {'\n'}Fais-moi un teaser de 15 s pour une{'\n'}marque de café, format vertical.{'\n\n'}
            <span className="text-muted"># Assistant → outils Prismora</span>
            {'\n'}
            <span className="text-violet">generate_image</span> × 3 <span className="text-muted">// planches</span>
            {'\n'}
            <span className="text-violet">generate_video</span> × 3 <span className="text-muted">// 5 s chacune</span>
            {'\n'}
            <span className="text-violet">generate_audio</span> <span className="text-muted">// musique</span>
            {'\n'}
            <span className="text-violet">edit_timeline</span> <span className="text-muted">// montage 9:16</span>
            {'\n\n'}
            <span className="text-accent">✓ teaser_cafe.mp4</span>
          </code>
        </pre>
      </section>

      {/* Featured tools */}
      <section className="mt-20 grid gap-3 md:grid-cols-2">
        <AppLink href="/image/character" className="group relative min-h-72 overflow-hidden rounded-3xl border border-white/6">
          <Art seed="contest-banner-3" animated className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-black/10" />
          <div className="relative flex h-full flex-col justify-end p-6">
            <UserRound className="h-6 w-6 text-accent" aria-hidden="true" />
            <h2 className="mt-3 font-display text-2xl font-semibold uppercase">Personnage cohérent</h2>
            <p className="mt-1 max-w-sm text-sm text-fg/75">Quelques photos d’une personne suffisent pour la placer dans n’importe quelle scène, avec le même visage.</p>
          </div>
        </AppLink>
        <AppLink href="/image/inpaint" className="group relative min-h-72 overflow-hidden rounded-3xl border border-white/6">
          <Art seed="gpu-cloud-9" animated className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-black/10" />
          <div className="relative flex h-full flex-col justify-end p-6">
            <Scissors className="h-6 w-6 text-violet" aria-hidden="true" />
            <h2 className="mt-3 font-display text-2xl font-semibold uppercase">Inpaint au pinceau</h2>
            <p className="mt-1 max-w-sm text-sm text-fg/75">Peignez une zone, décrivez ce qui doit y apparaître : le reste de l’image ne bouge pas.</p>
          </div>
        </AppLink>
      </section>

      <section className="my-24 text-center">
        <h2 className="font-display text-4xl font-semibold uppercase tracking-tight md:text-6xl">
          Une idée.
          <span className="block bg-gradient-to-r from-accent-soft via-accent to-violet bg-clip-text text-transparent">Tous les formats.</span>
        </h2>
        <Link to="/ai/image" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 font-semibold text-ink-950 hover:brightness-110">
          Commencer gratuitement <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </div>
  )
}
