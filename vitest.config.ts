import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const src = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  resolve: {
    // Tests run against sources, so no build is needed first.
    alias: {
      '@unibridge/core/vite': src('./packages/core/src/vite/index.ts'),
      '@unibridge/core/mock': src('./packages/core/src/mock/index.ts'),
      '@unibridge/core': src('./packages/core/src/index.ts'),
      '@unibridge/react': src('./packages/react/src/index.ts'),
      '@unibridge/vue': src('./packages/vue/src/index.ts'),
      '@unibridge/signed-payload': src('./packages/signed-payload/src/index.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['packages/*/src/**/*.test.{ts,tsx}', 'apps/playground/src/**/*.test.ts'],
  },
})
