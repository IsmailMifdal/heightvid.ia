import { useCallback, useEffect, useRef, useState } from 'react'
import type { GenerationInput, ToolId } from '~/lib/catalog'
import { deleteJob, generate, listJobs } from '~/server/functions'
import type { JobDTO } from '~/server/jobs'
import { useAccount } from './account'

export type { JobDTO }

const POLL_MS = 2500

/**
 * Generation history for a set of tools, kept on the server. Polls while any job is running and
 * refreshes the credit balance when jobs are submitted or settle (a failed job is refunded).
 */
export function useJobs(tools: ToolId[]) {
  const { user, refresh } = useAccount()
  const [jobs, setJobs] = useState<JobDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const key = tools.join(',')
  const prevRunning = useRef(0)

  const load = useCallback(async () => {
    const res = await listJobs({ data: { tools: key.split(',') as ToolId[] } })
    if (res.ok) setJobs(res.data)
    setLoading(false)
  }, [key])

  useEffect(() => {
    if (!user) {
      setJobs([])
      setLoading(false)
      return
    }
    setLoading(true)
    void load()
  }, [user?.id, load]) // eslint-disable-line react-hooks/exhaustive-deps

  const running = jobs.filter((j) => j.status === 'running').length
  useEffect(() => {
    if (running === 0) return
    const timer = window.setInterval(() => void load(), POLL_MS)
    return () => window.clearInterval(timer)
  }, [running, load])

  // A job just settled: the balance may have changed (refund on failure).
  useEffect(() => {
    if (running < prevRunning.current) void refresh()
    prevRunning.current = running
  }, [running, refresh])

  const submit = useCallback(
    async (input: GenerationInput): Promise<{ ok: true } | { ok: false; error: string; code?: 'auth' | 'credits' }> => {
      setSubmitting(true)
      setError(null)
      try {
        const res = await generate({ data: input })
        if (!res.ok) {
          setError(res.error)
          return res
        }
        setJobs((current) => [res.data, ...current])
        void refresh()
        return { ok: true }
      } catch {
        const msg = 'Connexion au serveur impossible. Vérifiez votre réseau et réessayez.'
        setError(msg)
        return { ok: false, error: msg }
      } finally {
        setSubmitting(false)
      }
    },
    [refresh],
  )

  const remove = useCallback(async (id: string) => {
    setJobs((current) => current.filter((j) => j.id !== id || j.status === 'running'))
    await deleteJob({ data: { id } })
  }, [])

  return { jobs, loading, submitting, error, setError, submit, remove }
}
