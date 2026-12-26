import { defineConfig, devices } from '@playwright/test'

// Playwright forces FORCE_COLOR=1 in workers. Translate the inherited preference
// before spawning them so Node never receives both flags.
if (process.env.NO_COLOR) {
  process.env.FORCE_COLOR ??= '0'
  delete process.env.NO_COLOR
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'built',
      testMatch: /built-variants\.spec\.ts/,
    },
    {
      name: 'mock',
      testMatch: /mock-flows\.spec\.ts/,
      use: { baseURL: 'http://127.0.0.1:5173' },
    },
  ],
  webServer: {
    command: 'yarn workspace @unibridge/playground exec vite --host 127.0.0.1 --port 5173 --strictPort',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
