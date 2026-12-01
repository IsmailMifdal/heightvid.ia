import { createFileRoute } from '@tanstack/react-router'
import { AudioLines, Mic, Music } from 'lucide-react'
import { useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { Field, ToolLayout, inputClass } from '~/components/ToolLayout'
import { MUSIC, SFX, TTS, TTS_CHARS_PER_CREDIT, quote, type GenerationInput } from '~/lib/catalog'
import { useJobs } from '~/lib/jobs'

type Tab = 'tts' | 'music' | 'sfx'

export const Route = createFileRoute('/audio')({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } => ({
    tab: s.tab === 'music' || s.tab === 'sfx' || s.tab === 'tts' ? s.tab : undefined,
  }),
  head: () => ({ meta: [{ title: 'Audio · Prismora' }] }),
  component: AudioPage,
})

const TABS = [
  { id: 'tts', label: 'Voix off', icon: Mic, engine: TTS.name },
  { id: 'music', label: 'Musique', icon: Music, engine: MUSIC.name },
  { id: 'sfx', label: 'Bruitages', icon: AudioLines, engine: SFX.name },
] as const

function AudioPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const tab: Tab = search.tab ?? 'tts'
  const { jobs, loading, submitting, submit, remove } = useJobs(['tts', 'music', 'sfx'])
  const [text, setText] = useState('')
  const [voice, setVoice] = useState(TTS.voices[0])
  const [musicPrompt, setMusicPrompt] = useState('')
  const [sfxPrompt, setSfxPrompt] = useState('')
  const [duration, setDuration] = useState(5)
  const [error, setError] = useState<ComposerError | null>(null)

  const input: GenerationInput =
    tab === 'tts' ? { tool: 'tts', text, voice } : tab === 'music' ? { tool: 'music', prompt: musicPrompt } : { tool: 'sfx', prompt: sfxPrompt, duration }
  const current = TABS.find((t) => t.id === tab)!

  return (
    <ToolLayout
      eyebrow="Audio"
      title={current.label}
      description={
        tab === 'tts'
          ? 'Transformez un texte en voix naturelle, dans plus de 25 langues dont le français.'
          : tab === 'music'
            ? 'Décrivez un style, une ambiance, des instruments : obtenez un extrait musical d’environ 30 secondes.'
            : 'Décrivez un son (porte qui grince, pluie sur un toit, foule) et choisissez sa durée.'
      }
      engine={current.engine}
      cost={quote(input)}
      busy={submitting}
      error={error}
      jobs={jobs}
      loading={loading}
      onRemove={remove}
      emptyHint="Vos fichiers audio apparaîtront ici."
      onSubmit={async () => {
        const empty = tab === 'tts' ? !text.trim() : tab === 'music' ? !musicPrompt.trim() : !sfxPrompt.trim()
        if (empty) return setError({ message: tab === 'tts' ? 'Saisissez le texte à lire.' : 'Décrivez le son voulu.' })
        setError(null)
        const res = await submit(input)
        if (!res.ok) setError({ message: res.error, code: res.code })
      }}
    >
      <div role="tablist" aria-label="Type d’audio" className="grid grid-cols-3 rounded-xl border border-white/8 bg-white/4 p-0.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => {
              setError(null)
              void navigate({ search: { tab: t.id }, replace: true })
            }}
            className={`flex items-center justify-center gap-1.5 rounded-[10px] py-1.5 text-sm ${tab === t.id ? 'bg-white/12' : 'text-muted hover:text-fg'}`}
          >
            <t.icon className="h-4 w-4" aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'tts' && (
        <>
          <Field label="Texte" hint={`${text.length}/${TTS.maxChars}`}>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={TTS.maxChars} className={inputClass} placeholder="Bienvenue sur Prismora. Aujourd’hui, nous allons…" />
          </Field>
          <Field label="Voix">
            <select value={voice} onChange={(e) => setVoice(e.target.value)} className={inputClass}>
              {TTS.voices.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
          <p className="text-xs text-muted">1 crédit par tranche de {TTS_CHARS_PER_CREDIT} caractères (2 minimum).</p>
        </>
      )}

      {tab === 'music' && (
        <Field label="Description" hint="en anglais de préférence">
          <textarea value={musicPrompt} onChange={(e) => setMusicPrompt(e.target.value)} rows={4} maxLength={1000} className={inputClass} placeholder="Upbeat lo-fi hip hop, warm Rhodes piano, vinyl crackle, 85 BPM" />
        </Field>
      )}

      {tab === 'sfx' && (
        <>
          <Field label="Description" hint="en anglais de préférence">
            <textarea value={sfxPrompt} onChange={(e) => setSfxPrompt(e.target.value)} rows={3} maxLength={500} className={inputClass} placeholder="Heavy rain on a tin roof with distant thunder" />
          </Field>
          <Field label="Durée" hint={`${duration} s · 1 crédit par ${SFX.secondsPerCredit} s (${SFX.minCost} minimum)`}>
            <input type="range" min={SFX.minSeconds} max={SFX.maxSeconds} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="w-full accent-[var(--color-accent)]" aria-label="Durée en secondes" />
          </Field>
        </>
      )}
    </ToolLayout>
  )
}
