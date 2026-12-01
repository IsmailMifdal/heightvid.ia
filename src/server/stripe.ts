/**
 * Minimal Stripe REST client (form-encoded requests, no SDK).
 * Webhook events are authenticated by fetching them back from Stripe by id,
 * so no webhook signing secret is needed. STRIPE_API_URL can point at a fake for tests.
 */
const API = () => process.env.STRIPE_API_URL ?? 'https://api.stripe.com'

export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY)

export class StripeError extends Error {}

function encode(params: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(params).flatMap(([key, value]) => {
    if (value === undefined || value === null) return []
    const name = prefix ? `${prefix}[${key}]` : key
    if (Array.isArray(value)) return value.flatMap((v, i) => (typeof v === 'object' ? encode(v as Record<string, unknown>, `${name}[${i}]`) : [`${encodeURIComponent(`${name}[${i}]`)}=${encodeURIComponent(String(v))}`]))
    if (typeof value === 'object') return encode(value as Record<string, unknown>, name)
    return [`${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`]
  })
}

export async function stripe<T>(method: 'GET' | 'POST', path: string, params?: Record<string, unknown>): Promise<T> {
  const body = params ? encode(params).join('&') : undefined
  const url = method === 'GET' && body ? `${API()}${path}?${body}` : `${API()}${path}`
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      ...(method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: method === 'POST' ? body : undefined,
  })
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
  if (!res.ok) throw new StripeError(json.error?.message ?? `Stripe HTTP ${res.status}`)
  return json as T
}

export interface CheckoutSession {
  id: string
  url: string | null
  mode: 'payment' | 'subscription'
  status: 'open' | 'complete' | 'expired'
  payment_status: 'paid' | 'unpaid' | 'no_payment_required'
  client_reference_id: string | null
  customer: string | null
  subscription: string | null
  invoice: string | null
  metadata: Record<string, string>
}

export interface Invoice {
  id: string
  status: string
  billing_reason: string | null
  subscription?: string | null
  parent?: { subscription_details?: { subscription?: string; metadata?: Record<string, string> } } | null
  subscription_details?: { metadata?: Record<string, string> } | null
}

export interface Subscription {
  id: string
  status: string
  metadata: Record<string, string>
}

export interface StripeEvent {
  id: string
  type: string
  data: { object: Record<string, unknown> }
}
