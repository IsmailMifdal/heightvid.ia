import { randomUUID } from 'node:crypto'
import type postgres from 'postgres'
import { TOOL_KIND, quote, type GenerationInput, type JobKind, type ToolId } from '~/lib/catalog'
import { debit, grant } from './credits'
import { db } from './db'
import { buildFalRequest, falConfigured, poll, submit, type Output } from './fal'

export interface JobDTO {
  id: string
  kind: JobKind
  tool: ToolId
  provider: 'fal' | 'mock'
  prompt: string
  modelName: string
  ratio: string | null
  count: number
  tags: string[]
  cost: number
  status: 'running' | 'done' | 'failed'
  progress: 'queued' | 'processing' | null
  outputs: Output[]
  error: string | null
  createdAt: number
}

interface JobRow {
  id: string
  user_id: string
  kind: JobKind
  tool: ToolId
  provider: 'fal' | 'mock'
  endpoint: string
  status: 'queued' | 'processing' | 'done' | 'failed'
  prompt: string
  model_name: string
  ratio: string | null
  count: number
  tags: string[]
  cost: number
  status_url: string | null
  response_url: string | null
  outputs: Output[]
  error: string | null
  created_at: Date
}

const toDTO = (r: JobRow): JobDTO => ({
  id: r.id,
  kind: r.kind,
  tool: r.tool,
  provider: r.provider,
  prompt: r.prompt,
  modelName: r.model_name,
  ratio: r.ratio,
  count: r.count,
  tags: r.tags,
  cost: r.cost,
  status: r.status === 'done' || r.status === 'failed' ? r.status : 'running',
  progress: r.status === 'queued' || r.status === 'processing' ? r.status : null,
  outputs: r.outputs,
  error: r.error,
  createdAt: r.created_at.getTime(),
})

export class InsufficientCreditsError extends Error {}

/** Demo mode (no FAL_KEY): how long a simulated job takes. */
const MOCK_MS: Record<JobKind, number> = { image: 4000, video: 8000, audio: 3000 }
/** A job still running after this long is failed and refunded. */
const TIMEOUT_MS = 30 * 60_000

export async function startJob(userId: string, input: GenerationInput): Promise<JobDTO> {
  const cost = quote(input)
  const kind = TOOL_KIND[input.tool]
  const jobId = randomUUID()

  if ((await debit(userId, cost, 'generation', jobId)) === null) {
    throw new InsufficientCreditsError(`Crédits insuffisants : cette génération coûte ${cost} crédits.`)
  }

  try {
    const live = falConfigured()
    // In demo mode files are not uploaded anywhere.
    const req = await buildFalRequest(input, live ? undefined : async () => 'mock://file')
    const sub = live ? await submit(req.endpoint, req.payload) : null
    const sql = await db()
    const rows = await sql<JobRow[]>`
      insert into jobs (id, user_id, kind, tool, provider, endpoint, status, prompt, model_name, ratio, count, tags, cost, request_id, status_url, response_url)
      values (${jobId}, ${userId}, ${kind}, ${input.tool}, ${live ? 'fal' : 'mock'}, ${req.endpoint}, 'queued', ${req.prompt.slice(0, 2000)},
              ${req.modelName}, ${req.ratio}, ${req.count}, ${req.tags}, ${cost}, ${sub?.requestId ?? null}, ${sub?.statusUrl ?? null}, ${sub?.responseUrl ?? null})
      returning *`
    return toDTO(rows[0])
  } catch (err) {
    await grant(userId, cost, 'refund', jobId)
    throw err
  }
}

async function finish(row: JobRow, result: { outputs: Output[] } | { error: string }): Promise<JobRow> {
  const sql = await db()
  const failed = 'error' in result
  // The status guard makes concurrent pollers settle a job (and refund it) exactly once.
  const rows = await sql<JobRow[]>`
    update jobs set status = ${failed ? 'failed' : 'done'},
      outputs = ${sql.json(failed ? [] : (result.outputs as unknown as postgres.JSONValue))},
      error = ${failed ? result.error.slice(0, 500) : null}, updated_at = now()
    where id = ${row.id} and status in ('queued', 'processing') returning *`
  if (rows.length === 0) return (await sql<JobRow[]>`select * from jobs where id = ${row.id}`)[0]
  if (failed) await grant(row.user_id, row.cost, 'refund', row.id)
  return rows[0]
}

async function refresh(row: JobRow): Promise<JobRow> {
  if (row.status === 'done' || row.status === 'failed') return row
  const age = Date.now() - row.created_at.getTime()
  if (age > TIMEOUT_MS) return finish(row, { error: 'Délai dépassé, crédits remboursés.' })

  if (row.provider === 'mock') {
    if (age < MOCK_MS[row.kind]) return row
    return finish(row, { outputs: Array.from({ length: row.count }, () => ({ type: 'mock' as const, url: '' })) })
  }

  try {
    const result = await poll(row.status_url!, row.response_url!)
    if (result.state === 'done') return finish(row, { outputs: result.outputs })
    if (result.state === 'failed') return finish(row, { error: result.error })
    if (result.progress !== row.status) {
      const sql = await db()
      await sql`update jobs set status = ${result.progress}, updated_at = now() where id = ${row.id} and status in ('queued', 'processing')`
      return { ...row, status: result.progress }
    }
    return row
  } catch {
    return row // network hiccup: try again on the next poll
  }
}

export async function listJobs(userId: string, tools: ToolId[]): Promise<JobDTO[]> {
  const sql = await db()
  const rows = await sql<JobRow[]>`
    select * from jobs where user_id = ${userId} and tool = any(${tools}) order by created_at desc limit 60`
  const refreshed = await Promise.all(rows.map(refresh))
  return refreshed.map(toDTO)
}

export async function deleteJob(userId: string, jobId: string): Promise<void> {
  const sql = await db()
  // Running jobs are kept so they still settle (and refund on failure).
  await sql`delete from jobs where id = ${jobId} and user_id = ${userId} and status in ('done', 'failed')`
}

