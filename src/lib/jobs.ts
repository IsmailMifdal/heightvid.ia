import { useCallback, useEffect, useState } from 'react'

export type JobKind = 'image' | 'video'

export interface Job {
  id: string
  kind: JobKind
  prompt: string
  modelName: string
  ratio: string
  /** Number of outputs (images) or 1 for video. */
  count: number
  cost: number
  /** Short labels shown under the job, e.g. "2K", "10 s", "Orbite 360°". */
  tags: string[]
  createdAt: number
  status: 'running' | 'done'
  progress: number
}

const MAX_STORED = 40
const DURATION_MS: Record<JobKind, number> = { image: 2600, video: 5200 }

function storageKey(kind: JobKind) {
  return `prismora:jobs:${kind}`
}

function loadJobs(kind: JobKind): Job[] {
  try {
    const raw = window.localStorage.getItem(storageKey(kind))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    // Jobs interrupted by a reload are shown as finished: the simulation has no server to resume from.
    return (parsed as Job[]).map((j) => ({ ...j, status: 'done', progress: 100 }))
  } catch {
    return []
  }
}

function saveJobs(kind: JobKind, jobs: Job[]) {
  try {
    window.localStorage.setItem(storageKey(kind), JSON.stringify(jobs.slice(0, MAX_STORED)))
  } catch {
    // Ignore: history is a convenience.
  }
}

/**
 * Simulated generation queue. Jobs progress on a timer and land in a per-kind history
 * kept in localStorage. Replace `submit` with a real API call to go beyond the mock-up.
 */
export function useJobs(kind: JobKind) {
  const [jobs, setJobs] = useState<Job[]>([])
  // Only write back once the stored history has been read, or the empty initial state would erase it.
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setJobs(loadJobs(kind))
    setReady(true)
  }, [kind])

  useEffect(() => {
    if (ready) saveJobs(kind, jobs)
  }, [ready, kind, jobs])

  const hasRunning = jobs.some((j) => j.status === 'running')

  useEffect(() => {
    if (!hasRunning) return
    const tickMs = 100
    const step = (100 * tickMs) / DURATION_MS[kind]
    const timer = window.setInterval(() => {
      setJobs((current) =>
        current.map((j) => {
          if (j.status !== 'running') return j
          // Ease out a little so the bar slows near the end, like a real queue.
          const progress = Math.min(100, j.progress + step * (j.progress > 80 ? 0.6 : 1.15))
          return progress >= 100 ? { ...j, progress: 100, status: 'done' } : { ...j, progress }
        }),
      )
    }, tickMs)
    return () => window.clearInterval(timer)
  }, [hasRunning, kind])

  const submit = useCallback(
    (job: Omit<Job, 'id' | 'kind' | 'createdAt' | 'status' | 'progress'>) => {
      const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
      setJobs((current) => [{ ...job, id, kind, createdAt: Date.now(), status: 'running', progress: 0 }, ...current])
      return id
    },
    [kind],
  )

  const remove = useCallback((id: string) => setJobs((current) => current.filter((j) => j.id !== id)), [])
  const clear = useCallback(() => setJobs((current) => current.filter((j) => j.status === 'running')), [])

  return { jobs, submit, remove, clear }
}
