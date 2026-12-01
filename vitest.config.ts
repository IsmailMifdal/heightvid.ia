import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

// Kept separate from vite.config.ts so unit tests don't load the TanStack Start / Nitro build plugins.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})
