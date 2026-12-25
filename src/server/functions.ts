import { randomUUID } from 'node:crypto'
import { createServerFn } from '@tanstack/react-start'
import { getRequestUrl } from '@tanstack/react-start/server'
import { SHORT, SIGNUP_CREDITS, type GenerationInput, type PlanId, type ToolId } from '~/lib/catalog'
import { AuthError, createSession, currentUser, destroySession, hashPassword, redeemSuperuserCode, requireUser, verifyPassword } from './auth'
import { billingPortalUrl, confirmCheckout as confirm, createCheckoutSession } from './billing'
import { debit, grant } from './credits'
import { db } from './db'
import { FalError, falConfigured, localModels } from './fal'
import { InsufficientCreditsError, deleteJob as removeJob, listJobs as list, startJob, type JobDTO } from './jobs'
import { writeScript, type Script } from './script'
import { StripeError, stripeConfigured } from './stripe'
import { ValidationError, prepareGeneration } from './validate'

/** Expected failures come back as values so the UI can show them; anything else is a 500. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: string; code?: 'auth' | 'credits' }

function fail(err: unknown): { ok: false; error: string; code?: 'auth' | 'credits' } {
  if (err instanceof AuthError) return { ok: false, error: err.message, code: 'auth' }
  if (err instanceof InsufficientCreditsError) return { ok: false, error: err.message, code: 'credits' }
  if (err instanceof ValidationError) return { ok: false, error: err.message }
  if (err instanceof FalError) return { ok: false, error: `Le service de génération a refusé la requête : ${err.message}` }
  if (err instanceof StripeError) return { ok: false, error: `Paiement : ${err.message}` }
  console.error(err)
  return { ok: false, error: 'Une erreur inattendue est survenue. Réessayez dans un instant.' }
}

const origin = () => getRequestUrl().origin

/* ---------------- Account ---------------- */

export interface Account {
  user: { id: string; email: string; name: string; credits: number; unlimited: boolean; plan: string; hasBilling: boolean } | null
  generationLive: boolean
  /** Open models on this machine stand in for fal.ai (local/start.sh). */
  localModels: boolean
  paymentsLive: boolean
}

export const getAccount = createServerFn({ method: 'GET' }).handler(async (): Promise<Account> => {
  let user = null
  try {
    const u = await currentUser()
    if (u) user = { id: u.id, email: u.email, name: u.name, credits: u.credits, unlimited: u.unlimited, plan: u.plan, hasBilling: Boolean(u.stripeCustomerId) }
  } catch (err) {
    console.error('getAccount', err) // database down: render the site logged-out rather than crash
  }
  return { user, generationLive: falConfigured(), localModels: localModels(), paymentsLive: stripeConfigured() }
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const signup = createServerFn({ method: 'POST' })
  .validator((d: { email: string; name: string; password: string }) => d)
  .handler(async ({ data }): Promise<Result<null>> => {
    try {
      const email = String(data.email ?? '').trim().toLowerCase()
      const name = String(data.name ?? '').trim().slice(0, 60)
      const password = String(data.password ?? '')
      if (!EMAIL_RE.test(email)) throw new ValidationError('Adresse e-mail invalide.')
      if (name.length < 2) throw new ValidationError('Indiquez votre nom (2 caractères minimum).')
      if (password.length < 8) throw new ValidationError('Le mot de passe doit faire au moins 8 caractères.')
      if (password.length > 200) throw new ValidationError('Mot de passe trop long.')
      const sql = await db()
      const rows = await sql<{ id: string }[]>`
        insert into users (email, name, password_hash) values (${email}, ${name}, ${await hashPassword(password)})
        on conflict (email) do nothing returning id`
      if (rows.length === 0) throw new ValidationError('Un compte existe déjà avec cette adresse. Connectez-vous.')
      await grant(rows[0].id, SIGNUP_CREDITS, 'signup', rows[0].id)
      await createSession(rows[0].id)
      return { ok: true, data: null }
    } catch (err) {
      return fail(err)
    }
  })

export const login = createServerFn({ method: 'POST' })
  .validator((d: { email: string; password: string }) => d)
  .handler(async ({ data }): Promise<Result<null>> => {
    try {
      const email = String(data.email ?? '').trim().toLowerCase()
      const sql = await db()
      const rows = await sql<{ id: string; password_hash: string }[]>`select id, password_hash from users where email = ${email}`
      const ok = rows[0] ? await verifyPassword(String(data.password ?? ''), rows[0].password_hash) : false
      if (!ok) throw new ValidationError('E-mail ou mot de passe incorrect.')
      await createSession(rows[0].id)
      return { ok: true, data: null }
    } catch (err) {
      return fail(err)
    }
  })

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  await destroySession()
  return { ok: true as const }
})

export const activateSuperuser = createServerFn({ method: 'POST' })
  .validator((d: { code: string }) => d)
  .handler(async ({ data }): Promise<Result<null>> => {
    try {
      const user = await requireUser()
      const outcome = await redeemSuperuserCode(user.id, String(data.code ?? '').slice(0, 200))
      if (outcome === 'used') throw new ValidationError('Ce code a déjà été utilisé.')
      if (outcome === 'invalid') throw new ValidationError('Code incorrect.')
      return { ok: true, data: null }
    } catch (err) {
      return fail(err)
    }
  })

export interface LedgerEntry {
  id: string
  delta: number
  reason: string
  createdAt: number
}

export const getLedger = createServerFn({ method: 'GET' }).handler(async (): Promise<Result<LedgerEntry[]>> => {
  try {
    const user = await requireUser()
    const sql = await db()
    const rows = await sql<{ id: string; delta: number; reason: string; created_at: Date }[]>`
      select id::text, delta, reason, created_at from credit_ledger where user_id = ${user.id} order by created_at desc limit 50`
    return { ok: true, data: rows.map((r) => ({ id: r.id, delta: r.delta, reason: r.reason, createdAt: r.created_at.getTime() })) }
  } catch (err) {
    return fail(err)
  }
})

/* ---------------- Generation ---------------- */

export const generate = createServerFn({ method: 'POST' })
  .validator((d: GenerationInput) => d)
  .handler(async ({ data }): Promise<Result<JobDTO>> => {
    try {
      const user = await requireUser()
      const input = await prepareGeneration(data)
      return { ok: true, data: await startJob(user, input) }
    } catch (err) {
      return fail(err)
    }
  })

/** Studio Shorts: turns an idea into an editable script. Costs SHORT.scriptCost, refunded on failure. */
export const generateScript = createServerFn({ method: 'POST' })
  .validator((d: { idea: string; scenes: number }) => d)
  .handler(async ({ data }): Promise<Result<Script>> => {
    try {
      const user = await requireUser()
      const idea = String(data.idea ?? '').trim()
      const count = Number(data.scenes)
      if (idea.length < 5) throw new ValidationError('Décrivez votre idée en quelques mots.')
      if (idea.length > SHORT.maxIdeaChars) throw new ValidationError(`Idée trop longue : ${SHORT.maxIdeaChars} caractères maximum.`)
      if (!Number.isInteger(count) || count < SHORT.minScenes || count > SHORT.maxScenes) throw new ValidationError('Nombre de scènes invalide.')
      const ref = randomUUID()
      const cost = user.unlimited ? 0 : SHORT.scriptCost
      if ((await debit(user.id, cost, 'script', ref)) === null) throw new InsufficientCreditsError('Crédits insuffisants pour écrire le script.')
      try {
        return { ok: true, data: await writeScript(idea, count) }
      } catch (err) {
        await grant(user.id, cost, 'refund', ref)
        throw err
      }
    } catch (err) {
      return fail(err)
    }
  })

export const listJobs = createServerFn({ method: 'GET' })
  .validator((d: { tools: ToolId[] }) => d)
  .handler(async ({ data }): Promise<Result<JobDTO[]>> => {
    try {
      const user = await requireUser()
      const tools = (Array.isArray(data.tools) ? data.tools : []).filter((t) => typeof t === 'string').slice(0, 12)
      return { ok: true, data: await list(user.id, tools) }
    } catch (err) {
      return fail(err)
    }
  })

export const deleteJob = createServerFn({ method: 'POST' })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }): Promise<Result<null>> => {
    try {
      const user = await requireUser()
      if (!/^[0-9a-f-]{36}$/.test(String(data.id))) throw new ValidationError('Identifiant invalide.')
      await removeJob(user.id, data.id)
      return { ok: true, data: null }
    } catch (err) {
      return fail(err)
    }
  })

/* ---------------- Payments ---------------- */

export const startCheckout = createServerFn({ method: 'POST' })
  .validator((d: { type: 'pack'; id: string } | { type: 'plan'; id: PlanId; yearly: boolean }) => d)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const user = await requireUser()
      if (!stripeConfigured()) throw new ValidationError('Le paiement n’est pas encore activé sur ce site.')
      const item = data.type === 'pack' ? { type: 'pack' as const, id: String(data.id) } : { type: 'plan' as const, id: data.id, yearly: Boolean(data.yearly) }
      if (item.type === 'plan' && !['creator', 'studio'].includes(item.id)) throw new ValidationError('Offre inconnue.')
      const url = await createCheckoutSession({ userId: user.id, email: user.email, customerId: user.stripeCustomerId, origin: origin(), item })
      return { ok: true, data: url }
    } catch (err) {
      return fail(err)
    }
  })

export const confirmCheckout = createServerFn({ method: 'POST' })
  .validator((d: { sessionId: string }) => d)
  .handler(async ({ data }): Promise<Result<number>> => {
    try {
      const user = await requireUser()
      if (!stripeConfigured()) throw new ValidationError('Le paiement n’est pas activé.')
      return { ok: true, data: await confirm(user.id, String(data.sessionId)) }
    } catch (err) {
      if (err instanceof Error && !(err instanceof AuthError) && !(err instanceof StripeError) && /Session|compte/.test(err.message)) {
        return { ok: false, error: err.message }
      }
      return fail(err)
    }
  })

export const openBillingPortal = createServerFn({ method: 'POST' }).handler(async (): Promise<Result<string>> => {
  try {
    const user = await requireUser()
    if (!stripeConfigured() || !user.stripeCustomerId) throw new ValidationError('Aucun abonnement à gérer.')
    return { ok: true, data: await billingPortalUrl(user.stripeCustomerId, origin()) }
  } catch (err) {
    return fail(err)
  }
})
