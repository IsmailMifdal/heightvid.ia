import { createFileRoute } from '@tanstack/react-router'
import { AudioLines, Mic, Music } from 'lucide-react'
import { useState } from 'react'
import type { ComposerError } from '~/components/Composer'
import { OptionRow } from '~/components/studio'
import { Field, ToolLayout, inputClass } from '~/components/ToolLayout'
import { MUSIC_ENGINES, MUSIC_SECONDS, SFX, TTS_ENGINES, quote, type GenerationInput } from '~/lib/catalog'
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
  { id: 'tts', label: 'Voix off', icon: Mic },
  { id: 'music', label: 'Musique', icon: Music },
  { id: 'sfx', label: 'Bruitages', icon: AudioLines },
] as const

function AudioPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const tab: Tab = search.tab ?? 'tts'
  const { jobs, loading, submitting, submit, remove } = useJobs(['tts', 'music', 'sfx'])
  const [text, setText] = useState('')
  const [ttsId, setTtsId] = useState(TTS_ENGINES[0].id)
  const [voice, setVoice] = useState(TTS_ENGINES[0].voices[0].id)
  const [musicId, setMusicId] = useState<string>(MUSIC_ENGINES[0].id)
  const [musicPrompt, setMusicPrompt] = useState('')
  const [sfxPrompt, setSfxPrompt] = useState('')
  const [duration, setDuration] = useState(5)
  const [error, setError] = useState<ComposerError | null>(null)

  const tts = TTS_ENGINES.find((e) => e.id === ttsId) ?? TTS_ENGINES[0]
  const music = MUSIC_ENGINES.find((e) => e.id === musicId) ?? MUSIC_ENGINES[0]
  const tooLong = tab === 'tts' ? text.length > tts.maxChars : tab === 'music' && musicPrompt.length > music.maxChars

  const input: GenerationInput =
    tab === 'tts' ? { tool: 'tts', engine: ttsId, text, voice } : tab === 'music' ? { tool: 'music', engine: musicId, prompt: musicPrompt } : { tool: 'sfx', prompt: sfxPrompt, duration }
  const current = TABS.find((t) => t.id === tab)!

  return (
    <ToolLayout
      eyebrow="Audio"
      title={current.label}
      description={
        tab === 'tts'
          ? 'Transformez un texte en voix naturelle, en français et dans d’autres langues.'
          : tab === 'music'
            ? `Décrivez un style, une ambiance, des instruments : obtenez un extrait musical d’environ ${MUSIC_SECONDS} secondes.`
            : 'Décrivez un son (porte qui grince, pluie sur un toit, foule) et choisissez sa durée.'
      }
      engine={tab === 'tts' ? tts.name : tab === 'music' ? music.name : SFX.name}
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
        if (tooLong) return setError({ message: `Texte trop long pour ce moteur : ${tab === 'tts' ? tts.maxChars : music.maxChars} caractères maximum.` })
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
          <Field label="Moteur">
            <div className="rounded-xl border border-white/8 p-1">
              {TTS_ENGINES.map((e) => (
                <OptionRow
                  key={e.id}
                  selected={e.id === ttsId}
                  onSelect={() => {
                    setTtsId(e.id)
                    setVoice(e.voices[0].id)
                    setError(null)
                  }}
                  title={e.name}
                  subtitle={e.tagline}
                />
              ))}
            </div>
          </Field>
          <Field label="Texte" hint={`${text.length}/${tts.maxChars}`}>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} className={inputClass} placeholder="Bienvenue sur Prismora. Aujourd’hui, nous allons…" />
          </Field>
          <Field label={tts.voiceLabel}>
            <select value={voice} onChange={(e) => setVoice(e.target.value)} className={inputClass} aria-label={tts.voiceLabel}>
              {tts.voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </Field>
          <p className="text-xs text-muted">1 crédit par tranche de {tts.charsPerCredit} caractères ({tts.minCost} minimum).</p>
        </>
      )}

      {tab === 'music' && (
        <>
        <Field label="Moteur">
          <div className="rounded-xl border border-white/8 p-1">
            {MUSIC_ENGINES.map((e) => (
              <OptionRow
                key={e.id}
                selected={e.id === musicId}
                onSelect={() => {
                  setMusicId(e.id)
                  setError(null)
                }}
                title={e.name}
                subtitle={e.tagline}
                aside={<span className="text-xs tabular-nums text-muted">{e.cost} ✦</span>}
              />
            ))}
          </div>
        </Field>
        <Field label="Description" hint={`en anglais de préférence · ${musicPrompt.length}/${music.maxChars}`}>
          <textarea value={musicPrompt} onChange={(e) => setMusicPrompt(e.target.value)} rows={4} className={inputClass} placeholder="Upbeat lo-fi hip hop, warm Rhodes piano, vinyl crackle, 85 BPM" />
        </Field>
        </>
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
