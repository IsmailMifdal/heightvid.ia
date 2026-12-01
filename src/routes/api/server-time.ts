import { createFileRoute } from '@tanstack/react-router'

/** Same shape as the endpoint observed on the analysed site; lets the client correct its clock. */
export const Route = createFileRoute('/api/server-time')({
  server: {
    handlers: {
      GET: () =>
        Response.json(
          { server_now_ms: Date.now(), source: 'server' },
          { headers: { 'Cache-Control': 'no-store' } },
        ),
    },
  },
})
