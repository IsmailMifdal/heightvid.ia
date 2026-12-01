import { createFileRoute } from '@tanstack/react-router'
import { handleStripeEvent } from '~/server/billing'
import { StripeError, stripeConfigured } from '~/server/stripe'

/**
 * Stripe webhook. Configure it in Stripe (Developers → Webhooks) for:
 * checkout.session.completed, checkout.session.async_payment_succeeded, invoice.paid,
 * customer.subscription.deleted. Events are re-fetched from Stripe by id, so a forged
 * body cannot grant credits.
 */
export const Route = createFileRoute('/api/stripe/webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!stripeConfigured()) return new Response('Stripe not configured', { status: 503 })
        let id: unknown
        try {
          id = ((await request.json()) as { id?: unknown }).id
        } catch {
          return new Response('Bad JSON', { status: 400 })
        }
        if (typeof id !== 'string') return new Response('Missing event id', { status: 400 })
        try {
          const outcome = await handleStripeEvent(id)
          return Response.json({ received: true, outcome })
        } catch (err) {
          // Unknown event id: not from our Stripe account (or forged). Don't ask Stripe to retry.
          if (err instanceof StripeError && /no such event/i.test(err.message)) return new Response('Unknown event', { status: 400 })
          console.error('stripe webhook', err)
          // 500 makes Stripe retry later.
          return new Response('Webhook handling failed', { status: 500 })
        }
      },
    },
  },
})
