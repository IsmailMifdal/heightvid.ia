import { createFileRoute } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, Loader2, PenLine, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorLine, type ComposerError } from '~/components/Composer'
import { GenerateButton, JobFeed, Segmented, Stepper } from '~/components/studio'
import { Field, inputClass } from '~/components/ToolLayout'
import { DemoBanner, SignInCard } from '~/components/Workspace'
import { useAccount } from '~/lib/account'
import { SHORT, TTS_ENGINES, quote, shortCost, shortSeconds, speechSeconds, type ShortInput, type ShortScene } from '~/lib/catalog'
import { useJobs } from '~/lib/jobs'
import { generateScript } from '~/server/functions'

export const Route = createFileRoute('/studios/shorts')({
  head: () => ({ meta: [{ title: 'Studio Shorts · Prismora' }] }),
  component: ShortsPage,
})

const DRAFT_KEY = 'prismora:short-draft'
const EMPTY_SCENE: ShortScene = { voice: '', image: '', motion: '' }
const IDEAS = ['3 erreurs qui ruinent votre café du matin', 'L’histoire étonnante du phare le plus isolé du monde', 'Pourquoi les chats dorment autant']

const DEFAULTS: ShortInput = {
  tool: 'short',
  scenes: [],
  style: '',
  imageEngine: SHORT.imageEngines[0].id,
  videoEngine: SHORT.videoEngines[0].id,
  voiceEngine: 'chatterbox',
  voice: 'french',
  musicEngine: SHORT.musicEngines[0].id,
  music: '',
  subtitles: true,
}

/** The script was paid for: keep the draft across reloads (per browser, best effort). */
function readDraft(): ShortInput | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as ShortInput | null
    return d && Array.isArray(d.scenes) ? { ...DEFAULTS, ...d } : null
  } catch {
    return null
  }
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly { id: string; label: string }[]; onChange: (id: string) => void }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

const engineOptions = (list: readonly { id: string; name: string; tagline: string }[]) => list.map((e) => ({ id: e.id, label: `${e.name} · ${e.tagline.toLowerCase()}` }))

function ShortsPage() {
  const { user, refresh } = useAccount()
  const { jobs, loading, submitting, submit, remove } = useJobs(['short'])
  const [idea, setIdea] = useState('')
  // Two scenes fit in the welcome credits, script included.
  const [count, setCount] = useState(user && (user.unlimited || user.credits > 40) ? 3 : 2)
  const [writing, setWriting] = useState(false)
  const [ideaError, setIdeaError] = useState<ComposerError | null>(null)
  const [draft, setDraft] = useState<ShortInput>(DEFAULTS)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<ComposerError | null>(null)

  useEffect(() => {
    const saved = readDraft()
    if (saved) setDraft(saved)
    setReady(true)
  }, [])
  useEffect(() => {
    if (!ready) return
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } catch {
      // storage unavailable: the draft just won't survive a reload
    }
  }, [draft, ready])

  const patch = (change: Partial<ShortInput>) => {
    setDraft((d) => ({ ...d, ...change }))
    setError(null)
  }
  const patchScene = (i: number, change: Partial<ShortScene>) => patch({ scenes: draft.scenes.map((s, j) => (j === i ? { ...s, ...change } : s)) })
  const move = (i: number, by: -1 | 1) => {
    const scenes = [...draft.scenes]
    ;[scenes[i], scenes[i + by]] = [scenes[i + by], scenes[i]]
    patch({ scenes })
  }

  const write = async (e: FormEvent) => {
    e.preventDefault()
    if (writing) return
    if (!user) return setIdeaError({ message: 'Connectez-vous pour écrire un script.', code: 'auth' })
    if (idea.trim().length < 5) return setIdeaError({ message: 'Décrivez votre idée en quelques mots.' })
    if (draft.scenes.some((s) => s.voice || s.image) && !window.confirm('Remplacer le script actuel ?')) return
    setIdeaError(null)
    setWriting(true)
    try {
      const res = await generateScript({ data: { idea, scenes: count } })
      if (res.ok) patch(res.data)
      else setIdeaError({ message: res.error, code: res.code })
      void refresh()
    } catch {
      setIdeaError({ message: 'Connexion au serveur impossible. Réessayez.' })
    } finally {
      setWriting(false)
    }
  }

  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    const missing = draft.scenes.findIndex((s) => !s.voice.trim() || !s.image.trim())
    if (missing >= 0) return setError({ message: `Scène ${missing + 1} : écrivez la voix et l’image.` })
    if (draft.musicEngine !== 'none' && !draft.music.trim()) return setError({ message: 'Décrivez l’ambiance musicale, ou choisissez « Sans musique ».' })
    setError(null)
    const res = await submit(draft)
    if (!res.ok) setError({ message: res.error, code: res.code })
  }

  const cost = quote(draft)
  const detail = shortCost(draft)
  const eleven = TTS_ENGINES.find((v) => v.id === 'elevenlabs')!

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      <DemoBanner />
      <header className="pt-10">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Studio Shorts</p>
        <h1 className="mt-2 max-w-3xl font-display text-3xl font-semibold tracking-tight md:text-5xl">D’une idée à un short prêt à publier</h1>
        <p className="mt-3 max-w-2xl text-muted">Script, images animées, voix française, musique et sous-titres, montés en vidéo verticale. Vous relisez le script avant de lancer la création.</p>
      </header>

      <form onSubmit={write} className="mt-8 rounded-3xl border border-white/8 bg-ink-900 p-5">
        <Field label="1. Votre idée" hint={`${idea.length}/${SHORT.maxIdeaChars}`}>
          <textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={2} maxLength={SHORT.maxIdeaChars} aria-label="Votre idée" className={inputClass} placeholder="Ex. : 3 erreurs qui ruinent votre café du matin" />
        </Field>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {IDEAS.map((i) => (
            <button key={i} type="button" onClick={() => setIdea(i)} className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-muted hover:border-white/25 hover:text-fg">
              {i}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted">Scènes</span>
          <Stepper label="Nombre de scènes" value={count} min={SHORT.minScenes} max={SHORT.maxScenes} onChange={setCount} />
          <span className="text-xs text-muted">≈ {count * SHORT.clipSeconds} s</span>
          <button type="submit" disabled={writing} className="ml-auto flex h-11 items-center gap-2 rounded-xl bg-white px-4 font-semibold text-ink-950 hover:bg-white/90 disabled:opacity-70">
            {writing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <PenLine className="h-4 w-4" aria-hidden="true" />}
            {writing ? 'Écriture…' : 'Écrire le script'}
            <span className="flex items-center gap-0.5 text-sm font-normal tabular-nums">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {user?.unlimited ? 0 : SHORT.scriptCost}
              <span className="sr-only"> crédit</span>
            </span>
          </button>
        </div>
        {ideaError && <ErrorLine error={ideaError} />}
        {draft.scenes.length === 0 && (
          <button type="button" onClick={() => patch({ scenes: Array.from({ length: count }, () => ({ ...EMPTY_SCENE })) })} className="mt-3 text-sm text-muted underline underline-offset-2 hover:text-fg">
            Écrire le script moi-même
          </button>
        )}
      </form>

      {draft.scenes.length > 0 && (
        <form onSubmit={create} className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_360px]">
          <section aria-labelledby="script" className="min-w-0 space-y-4">
            <h2 id="script" className="text-sm font-medium">
              2. Le script <span className="font-normal text-muted">· environ {shortSeconds(draft.scenes)} s</span>
            </h2>
            {draft.scenes.map((s, i) => (
              <fieldset key={i} className="space-y-3 rounded-2xl border border-white/8 bg-ink-900 p-4">
                <legend className="sr-only">Scène {i + 1}</legend>
                <div className="flex items-center gap-1">
                  <span className="mr-auto font-display text-sm font-semibold text-accent">Scène {i + 1}</span>
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-fg disabled:opacity-30" aria-label={`Monter la scène ${i + 1}`}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" disabled={i === draft.scenes.length - 1} onClick={() => move(i, 1)} className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-fg disabled:opacity-30" aria-label={`Descendre la scène ${i + 1}`}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" disabled={draft.scenes.length <= SHORT.minScenes} onClick={() => patch({ scenes: draft.scenes.filter((_, j) => j !== i) })} className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-fg disabled:opacity-30" aria-label={`Supprimer la scène ${i + 1}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <Field label="Voix off" hint={`${s.voice.length}/${SHORT.maxVoiceChars} · ${speechSeconds(s.voice).toFixed(1).replace('.', ',')} s`}>
                  <textarea value={s.voice} onChange={(e) => patchScene(i, { voice: e.target.value })} rows={2} maxLength={SHORT.maxVoiceChars} aria-label={`Voix off de la scène ${i + 1}`} className={inputClass} placeholder="Ce que dit la voix pendant cette scène" />
                </Field>
                <Field label="Image" hint="en anglais de préférence">
                  <textarea value={s.image} onChange={(e) => patchScene(i, { image: e.target.value })} rows={3} maxLength={SHORT.maxImageChars} aria-label={`Image de la scène ${i + 1}`} className={inputClass} placeholder="Close-up of a steaming coffee cup on a wooden table, morning light" />
                </Field>
                <Field label="Mouvement" hint="facultatif">
                  <input value={s.motion} onChange={(e) => patchScene(i, { motion: e.target.value })} maxLength={SHORT.maxMotionChars} aria-label={`Mouvement de la scène ${i + 1}`} className={inputClass} placeholder="Steam rises, slow camera push-in" />
                </Field>
              </fieldset>
            ))}
            {draft.scenes.length < SHORT.maxScenes && (
              <button type="button" onClick={() => patch({ scenes: [...draft.scenes, { ...EMPTY_SCENE }] })} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 py-3 text-sm text-muted hover:border-white/30 hover:text-fg">
                <Plus className="h-4 w-4" aria-hidden="true" /> Ajouter une scène
              </button>
            )}
          </section>

          <section aria-labelledby="reglages" className="space-y-4 rounded-3xl border border-white/8 bg-ink-900 p-5 lg:sticky lg:top-20">
            <h2 id="reglages" className="text-sm font-medium">
              3. Les réglages
            </h2>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Style visuel commun</span>
              <input value={draft.style} onChange={(e) => patch({ style: e.target.value })} maxLength={SHORT.maxStyleChars} className={inputClass} placeholder="cinematic, warm light, film grain" />
            </label>
            <Select label="Images" value={draft.imageEngine} onChange={(imageEngine) => patch({ imageEngine })} options={engineOptions(SHORT.imageEngines)} />
            <Select label="Animation" value={draft.videoEngine} onChange={(videoEngine) => patch({ videoEngine })} options={engineOptions(SHORT.videoEngines)} />
            <Select
              label="Voix"
              value={draft.voiceEngine === 'chatterbox' ? 'chatterbox' : draft.voice}
              onChange={(id) => patch(id === 'chatterbox' ? { voiceEngine: 'chatterbox', voice: 'french' } : { voiceEngine: 'elevenlabs', voice: id })}
              options={[{ id: 'chatterbox', label: 'Chatterbox · économique' }, ...eleven.voices.map((v) => ({ id: v.id, label: `ElevenLabs · ${v.label}` }))]}
            />
            <Select label="Musique" value={draft.musicEngine} onChange={(musicEngine) => patch({ musicEngine })} options={engineOptions(SHORT.musicEngines)} />
            {draft.musicEngine !== 'none' && (
              <input value={draft.music} onChange={(e) => patch({ music: e.target.value })} maxLength={SHORT.maxMusicChars} aria-label="Ambiance musicale" className={inputClass} placeholder="calm lo-fi, warm piano, soft beat" />
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">Sous-titres</span>
              <Segmented label="Sous-titres" options={['oui', 'non'] as const} value={draft.subtitles ? 'oui' : 'non'} onChange={(v) => patch({ subtitles: v === 'oui' })} format={(v) => (v === 'oui' ? 'Oui' : 'Non')} />
            </div>

            <dl className="space-y-1 border-t border-white/8 pt-4 text-xs text-muted">
              {(
                [
                  ['Images', detail.images],
                  ['Animation', detail.videos],
                  ['Voix', detail.voices],
                  ['Musique', detail.music],
                  ['Montage et sous-titres', detail.montage],
                ] as const
              ).map(([name, value]) => (
                <div key={name} className="flex justify-between">
                  <dt>{name}</dt>
                  <dd className="tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <GenerateButton cost={cost} busy={submitting} label="Créer le short" />
            {error ? <ErrorLine error={error} /> : user && !user.unlimited && user.credits < cost && <ErrorLine error={{ message: `Il vous manque ${cost - user.credits} crédits.${draft.scenes.length > SHORT.minScenes ? ' Avec moins de scènes, le short coûte moins cher.' : ''}`, code: 'credits' }} />}
          </section>
        </form>
      )}

      <div className="mt-12">
        {!user ? (
          <SignInCard action="créer un short" />
        ) : loading ? (
          <div className="shimmer h-40 rounded-2xl" aria-busy="true" />
        ) : jobs.length > 0 ? (
          <>
            <JobFeed
              jobs={jobs}
              onRemove={remove}
              onReuse={(j) => {
                if (!j.short) return
                patch({ ...DEFAULTS, ...j.short.input })
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />
            <p className="mt-8 text-xs text-muted">Avant de publier, signalez que la vidéo est générée par IA : TikTok, Instagram et YouTube proposent une option pour cela au moment de la mise en ligne.</p>
          </>
        ) : (
          <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-muted">Vos shorts apparaîtront ici.</p>
        )}
      </div>
    </div>
  )
}
