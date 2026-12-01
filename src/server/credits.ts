import { db } from './db'

/** Atomically takes credits; returns the new balance, or null when the balance is too low. */
export async function debit(userId: string, amount: number, reason: string, ref: string | null): Promise<number | null> {
  const sql = await db()
  return sql.begin(async (tx) => {
    const rows = await tx<{ credits: number }[]>`
      update users set credits = credits - ${amount} where id = ${userId} and credits >= ${amount} returning credits`
    if (rows.length === 0) return null
    await tx`insert into credit_ledger (user_id, delta, reason, ref) values (${userId}, ${-amount}, ${reason}, ${ref})`
    return rows[0].credits
  })
}

/**
 * Adds credits once per (reason, ref): replays of the same payment or webhook are no-ops.
 * Returns true when credits were added by this call.
 */
export async function grant(userId: string, amount: number, reason: string, ref: string | null): Promise<boolean> {
  const sql = await db()
  return sql.begin(async (tx) => {
    const inserted = await tx`
      insert into credit_ledger (user_id, delta, reason, ref) values (${userId}, ${amount}, ${reason}, ${ref})
      on conflict (reason, ref) where ref is not null do nothing returning id`
    if (inserted.length === 0) return false
    await tx`update users set credits = credits + ${amount} where id = ${userId}`
    return true
  })
}
