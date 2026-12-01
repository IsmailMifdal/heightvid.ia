import { useRouteContext, useRouter } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { Account } from '~/server/functions'

/** Account data loaded by the root route's beforeLoad; `refresh` re-runs it (e.g. after spending credits). */
export function useAccount(): Account & { refresh: () => Promise<void> } {
  const account = useRouteContext({ from: '__root__', select: (c) => c.account })
  const router = useRouter()
  const refresh = useCallback(() => router.invalidate(), [router])
  return { ...account, refresh }
}
