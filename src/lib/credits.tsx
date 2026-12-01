import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

const STORAGE_KEY = 'prismora:credits'
const STARTING_BALANCE = 200

interface CreditsValue {
  balance: number
  spend: (amount: number) => boolean
  add: (amount: number) => void
}

const CreditsContext = createContext<CreditsValue | null>(null)

function readStored(): number | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const value = raw === null ? NaN : Number(raw)
    return Number.isFinite(value) && value >= 0 ? value : null
  } catch {
    return null
  }
}

function writeStored(value: number) {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(value))
  } catch {
    // Storage unavailable (private mode): the balance just won't persist.
  }
}

export function CreditsProvider({ children }: { children: ReactNode }) {
  // Server and first client render use the default so hydration matches; storage is read after mount.
  const [balance, setBalanceState] = useState(STARTING_BALANCE)
  // Mirror of the balance so spend() can answer synchronously.
  const balanceRef = useRef(STARTING_BALANCE)

  const setBalance = useCallback((next: number) => {
    balanceRef.current = next
    setBalanceState(next)
    writeStored(next)
  }, [])

  useEffect(() => {
    const stored = readStored()
    if (stored !== null) {
      balanceRef.current = stored
      setBalanceState(stored)
    }
  }, [])

  const spend = useCallback(
    (amount: number) => {
      if (balanceRef.current < amount) return false
      setBalance(balanceRef.current - amount)
      return true
    },
    [setBalance],
  )

  const add = useCallback((amount: number) => setBalance(balanceRef.current + amount), [setBalance])

  const value = useMemo(() => ({ balance, spend, add }), [balance, spend, add])
  return <CreditsContext.Provider value={value}>{children}</CreditsContext.Provider>
}

export function useCredits(): CreditsValue {
  const ctx = useContext(CreditsContext)
  if (!ctx) throw new Error('useCredits must be used inside <CreditsProvider>')
  return ctx
}
