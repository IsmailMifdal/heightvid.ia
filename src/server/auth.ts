import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { deleteCookie, getCookie, getRequestUrl, setCookie } from '@tanstack/react-start/server'
import { db } from './db'

const COOKIE = 'hv_session'
const SESSION_DAYS = 30

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(key))),
  )
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scryptAsync(password, salt)
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hash] = stored.split('$')
  if (algo !== 'scrypt' || !salt || !hash) return false
  const expected = Buffer.from(hash, 'base64')
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64'))
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

export async function createSession(userId: string): Promise<void> {
  const sql = await db()
  const token = randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000)
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${sha256(token)}, ${userId}, ${expires})`
  // Housekeeping: drop this user's expired sessions.
  await sql`delete from sessions where user_id = ${userId} and expires_at < now()`
  setCookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: getRequestUrl().protocol === 'https:',
    path: '/',
    expires,
  })
}

export async function destroySession(): Promise<void> {
  const token = getCookie(COOKIE)
  if (token) {
    const sql = await db()
    await sql`delete from sessions where token_hash = ${sha256(token)}`
  }
  deleteCookie(COOKIE, { path: '/' })
}

export interface SessionUser {
  id: string
  email: string
  name: string
  credits: number
  /** Super user: generations are not debited. */
  unlimited: boolean
  plan: string
  stripeCustomerId: string | null
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = getCookie(COOKIE)
  if (!token) return null
  const sql = await db()
  const rows = await sql<{ id: string; email: string; name: string; credits: number; unlimited: boolean; plan: string; stripe_customer_id: string | null }[]>`
    select u.id, u.email, u.name, u.credits, u.unlimited, u.plan, u.stripe_customer_id
    from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${sha256(token)} and s.expires_at > now()`
  const row = rows[0]
  if (!row) return null
  return { id: row.id, email: row.email, name: row.name, credits: row.credits, unlimited: row.unlimited, plan: row.plan, stripeCustomerId: row.stripe_customer_id }
}

export class AuthError extends Error {}

export async function requireUser(): Promise<SessionUser> {
  const user = await currentUser()
  if (!user) throw new AuthError('Connectez-vous pour continuer.')
  return user
}

/**
 * Turns the account into a super user with the one-time code in SUPERUSER_CODE. The code works
 * once, ever: it is worthless afterwards, and a new one has to be set to add another super user.
 */
export async function redeemSuperuserCode(userId: string, code: string): Promise<'ok' | 'invalid' | 'used'> {
  const expected = process.env.SUPERUSER_CODE?.trim()
  if (!expected || expected.length < 20) return 'invalid'
  // Compare digests: same length whatever was typed, so the comparison leaks nothing.
  const digest = sha256(expected)
  if (!timingSafeEqual(Buffer.from(sha256(code.trim())), Buffer.from(digest))) return 'invalid'
  const sql = await db()
  return sql.begin(async (tx) => {
    const claimed = await tx`insert into used_codes (code_hash, user_id) values (${digest}, ${userId}) on conflict do nothing returning code_hash`
    if (claimed.length === 0) return 'used' as const
    await tx`update users set unlimited = true where id = ${userId}`
    return 'ok' as const
  })
}
