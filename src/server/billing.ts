import { CREDIT_PACKS, PLANS, YEARLY_DISCOUNT, type PlanId } from '~/lib/catalog'
import { grant } from './credits'
import { db } from './db'
import { stripe, type CheckoutSession, type Invoice, type StripeEvent, type Subscription } from './stripe'

export function planPrice(planId: PlanId, yearly: boolean) {
  const plan = PLANS.find((p) => p.id === planId)!
  const cents = yearly ? Math.round(plan.monthlyCents * 12 * (1 - YEARLY_DISCOUNT)) : plan.monthlyCents
  const credits = yearly ? plan.credits * 12 : plan.credits
  return { plan, cents, credits }
}

export async function createCheckoutSession(opts: {
  userId: string
  email: string
  customerId: string | null
  origin: string
  item: { type: 'pack'; id: string } | { type: 'plan'; id: PlanId; yearly: boolean }
}): Promise<string> {
  const base = {
    client_reference_id: opts.userId,
    success_url: `${opts.origin}/pricing?checkout={CHECKOUT_SESSION_ID}`,
    cancel_url: `${opts.origin}/pricing?checkout=cancel`,
    locale: 'fr',
    ...(opts.customerId ? { customer: opts.customerId } : { customer_email: opts.email }),
  }

  let session: CheckoutSession
  if (opts.item.type === 'pack') {
    const id = opts.item.id
    const pack = CREDIT_PACKS.find((p) => p.id === id)
    if (!pack) throw new Error('Pack inconnu.')
    const metadata = { user_id: opts.userId, credits: String(pack.credits), kind: 'pack' }
    session = await stripe<CheckoutSession>('POST', '/v1/checkout/sessions', {
      ...base,
      mode: 'payment',
      ...(opts.customerId ? {} : { customer_creation: 'always' }),
      line_items: [
        {
          quantity: 1,
          price_data: { currency: 'eur', unit_amount: pack.priceCents, product_data: { name: `${pack.credits} crédits Prismora` } },
        },
      ],
      metadata,
      payment_intent_data: { metadata },
    })
  } else {
    const { plan, cents, credits } = planPrice(opts.item.id, opts.item.yearly)
    const metadata = { user_id: opts.userId, credits: String(credits), plan: plan.id, kind: 'plan' }
    session = await stripe<CheckoutSession>('POST', '/v1/checkout/sessions', {
      ...base,
      mode: 'subscription',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'eur',
            unit_amount: cents,
            recurring: { interval: opts.item.yearly ? 'year' : 'month' },
            product_data: { name: `Prismora ${plan.name}${opts.item.yearly ? ' (annuel)' : ''}` },
          },
        },
      ],
      metadata,
      subscription_data: { metadata },
    })
  }
  if (!session.url) throw new Error('Stripe n’a pas renvoyé d’URL de paiement.')
  return session.url
}

async function saveCustomer(userId: string, customerId: string | null) {
  if (!customerId) return
  const sql = await db()
  await sql`update users set stripe_customer_id = ${customerId} where id = ${userId} and stripe_customer_id is null`
}

/**
 * Grants what a completed Checkout Session paid for. Idempotent: the ledger refuses a second
 * grant for the same session (packs) or invoice (subscriptions), so the success page and the
 * webhook can both call it.
 */
export async function fulfillSession(session: CheckoutSession): Promise<number> {
  const userId = session.metadata?.user_id ?? session.client_reference_id
  const credits = Number(session.metadata?.credits ?? 0)
  if (!userId || !credits) return 0
  await saveCustomer(userId, session.customer)

  if (session.mode === 'payment') {
    if (session.payment_status !== 'paid') return 0
    return (await grant(userId, credits, 'purchase', session.id)) ? credits : 0
  }
  if (session.status !== 'complete' || !session.invoice) return 0
  const sql = await db()
  await sql`update users set plan = ${session.metadata.plan ?? 'creator'} where id = ${userId}`
  return (await grant(userId, credits, 'subscription', session.invoice)) ? credits : 0
}

export async function confirmCheckout(userId: string, sessionId: string): Promise<number> {
  if (!/^cs_[\w]+$/.test(sessionId)) throw new Error('Session de paiement invalide.')
  const session = await stripe<CheckoutSession>('GET', `/v1/checkout/sessions/${sessionId}`)
  if ((session.metadata?.user_id ?? session.client_reference_id) !== userId) throw new Error('Ce paiement appartient à un autre compte.')
  return fulfillSession(session)
}

export async function billingPortalUrl(customerId: string, origin: string): Promise<string> {
  const portal = await stripe<{ url: string }>('POST', '/v1/billing_portal/sessions', { customer: customerId, return_url: `${origin}/account` })
  return portal.url
}

/** Webhook: the event is re-fetched from Stripe by id, which authenticates it without a signing secret. */
export async function handleStripeEvent(eventId: string): Promise<string> {
  if (!/^evt_[\w]+$/.test(eventId)) return 'ignored: bad id'
  const event = await stripe<StripeEvent>('GET', `/v1/events/${eventId}`)
  const obj = event.data.object

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const granted = await fulfillSession(obj as unknown as CheckoutSession)
      return `session fulfilled (+${granted})`
    }
    case 'invoice.paid': {
      const invoice = obj as unknown as Invoice
      const subId = invoice.parent?.subscription_details?.subscription ?? invoice.subscription
      if (!subId) return 'ignored: not a subscription invoice'
      const sub = await stripe<Subscription>('GET', `/v1/subscriptions/${subId}`)
      const userId = sub.metadata.user_id
      const credits = Number(sub.metadata.credits ?? 0)
      if (!userId || !credits) return 'ignored: no metadata'
      const sql = await db()
      await sql`update users set plan = ${sub.metadata.plan ?? 'creator'} where id = ${userId}`
      const granted = await grant(userId, credits, 'subscription', invoice.id)
      return `invoice ${granted ? 'credited' : 'already credited'}`
    }
    case 'customer.subscription.deleted': {
      const sub = obj as unknown as Subscription
      if (sub.metadata?.user_id) {
        const sql = await db()
        await sql`update users set plan = 'free' where id = ${sub.metadata.user_id}`
      }
      return 'plan reset'
    }
    default:
      return `ignored: ${event.type}`
  }
}
