import { useId, useMemo } from 'react'
import { createRng, hashString } from '~/lib/random'

/**
 * Procedural artwork derived from a seed string. It stands in for both the marketing
 * videos of the home page and the "generated" results of the mock-up: the same prompt
 * always gives the same picture, and it weighs a few hundred bytes instead of megabytes.
 */

type SceneKind = 'horizon' | 'orbs' | 'city' | 'waves'

interface Scene {
  kind: SceneKind
  sky: [string, string]
  colors: string[]
  sun: { x: number; y: number; r: number; color: string }
  ridges: string[]
  orbs: { x: number; y: number; r: number; color: string }[]
  buildings: { x: number; w: number; h: number; lit: { x: number; y: number }[] }[]
  waves: string[]
}

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h) % 360} ${s}% ${l}%)`

function ridgePath(rng: () => number, base: number, amplitude: number): string {
  let y = base + (rng() - 0.5) * amplitude
  const points = [`M0,100 L0,${y.toFixed(1)}`]
  for (let x = 5; x <= 100; x += 5) {
    y = Math.max(base - amplitude, Math.min(base + amplitude, y + (rng() - 0.5) * amplitude * 0.9))
    points.push(`L${x},${y.toFixed(1)}`)
  }
  return `${points.join(' ')} L100,100 Z`
}

function wavePath(rng: () => number, base: number): string {
  const amp = 2 + rng() * 5
  const freq = 0.05 + rng() * 0.09
  const phase = rng() * Math.PI * 2
  const points = [`M0,100`]
  for (let x = 0; x <= 100; x += 2) {
    points.push(`L${x},${(base + Math.sin(x * freq + phase) * amp).toFixed(1)}`)
  }
  return `${points.join(' ')} L100,100 Z`
}

function buildScene(seed: string): Scene {
  const rng = createRng(hashString(seed))
  const kinds: SceneKind[] = ['horizon', 'orbs', 'city', 'waves']
  const kind = kinds[Math.floor(rng() * kinds.length)]
  const hue = rng() * 360
  const hue2 = hue + 30 + rng() * 90
  const hue3 = hue + 160 + rng() * 40
  const colors = [hsl(hue, 85, 60), hsl(hue2, 80, 55), hsl(hue3, 70, 50), hsl(hue2 + 20, 90, 72)]

  return {
    kind,
    sky: [hsl(hue2, 55, 9 + rng() * 6), hsl(hue, 70, 30 + rng() * 20)],
    colors,
    sun: { x: 20 + rng() * 60, y: 25 + rng() * 30, r: 8 + rng() * 14, color: hsl(hue + 20, 95, 75) },
    ridges: [0, 1, 2].map((i) => ridgePath(rng, 55 + i * 12, 10 - i * 2)),
    orbs: Array.from({ length: 5 }, (_, i) => ({
      x: rng() * 100,
      y: rng() * 100,
      r: 18 + rng() * 30,
      color: colors[i % colors.length],
    })),
    buildings: Array.from({ length: 14 }, (_, i) => {
      const w = 5 + rng() * 6
      const h = 18 + rng() * 45
      const x = i * 7.4 - 2 + rng() * 2
      const lit = Array.from({ length: Math.floor(rng() * 7) }, () => ({
        x: x + 1 + rng() * (w - 2.5),
        y: 100 - h + 2 + rng() * (h - 6),
      }))
      return { x, w, h, lit }
    }),
    waves: [0, 1, 2, 3].map((i) => wavePath(rng, 45 + i * 12)),
  }
}

export interface ArtProps {
  seed: string
  className?: string
  /** Slow drift, like a looping background video. */
  animated?: boolean
  /** Accessible description; omit for decorative art. */
  label?: string
}

export function Art({ seed, className, animated = false, label }: ArtProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const scene = useMemo(() => buildScene(seed), [seed])
  const id = (name: string) => `${name}-${uid}`

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={scene.sky[0]} />
          <stop offset="1" stopColor={scene.sky[1]} />
        </linearGradient>
        <radialGradient id={id('sun')}>
          <stop offset="0" stopColor={scene.sun.color} />
          <stop offset="0.45" stopColor={scene.sun.color} stopOpacity="0.55" />
          <stop offset="1" stopColor={scene.sun.color} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('vignette')} cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </radialGradient>
        <filter id={id('blur')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={id('grain')}>
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>

      <rect width="100" height="100" fill={`url(#${id('sky')})`} />

      <g className={animated ? 'art-drift' : undefined}>
        {scene.kind === 'orbs' &&
          scene.orbs.map((o, i) => (
            <circle key={i} cx={o.x} cy={o.y} r={o.r} fill={o.color} opacity={0.85} filter={`url(#${id('blur')})`} />
          ))}

        {scene.kind !== 'orbs' && (
          <circle cx={scene.sun.x} cy={scene.sun.y} r={scene.sun.r * 2.2} fill={`url(#${id('sun')})`} />
        )}

        {scene.kind === 'horizon' &&
          scene.ridges.map((d, i) => (
            <path key={i} d={d} fill={scene.colors[i % scene.colors.length]} opacity={0.35 + i * 0.25} style={{ mixBlendMode: 'multiply' }} />
          ))}
        {scene.kind === 'horizon' && <path d={scene.ridges[2]} fill="#07080a" opacity={0.75} />}

        {scene.kind === 'city' && (
          <g>
            {scene.buildings.map((b, i) => (
              <g key={i}>
                <rect x={b.x} y={100 - b.h} width={b.w} height={b.h} fill="#0a0b0e" opacity={0.92} />
                {b.lit.map((w, j) => (
                  <rect key={j} x={w.x} y={w.y} width="1.1" height="1.4" fill={scene.colors[3]} opacity={0.9} />
                ))}
              </g>
            ))}
          </g>
        )}

        {scene.kind === 'waves' &&
          scene.waves.map((d, i) => (
            <path key={i} d={d} fill={scene.colors[i % scene.colors.length]} opacity={0.3 + i * 0.15} />
          ))}
      </g>

      <rect width="100" height="100" filter={`url(#${id('grain')})`} opacity="0.13" style={{ mixBlendMode: 'overlay' }} />
      <rect width="100" height="100" fill={`url(#${id('vignette')})`} />
    </svg>
  )
}
