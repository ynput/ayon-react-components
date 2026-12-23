import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.TEST_PORT ?? 3425)

// `yarn test`: the date logic in Node, and the stories in a browser through tests/harness.
// Browsers: `npx playwright install chromium webkit`
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  webServer: {
    command: `vite --config tests/harness/vite.config.ts --port ${port} --strictPort`,
    port,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'unit', testMatch: 'unit/**/*.spec.ts' },
    {
      name: 'chromium',
      testMatch: 'browser/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'webkit',
      testMatch: 'browser/**/*.spec.ts',
      use: { ...devices['Desktop Safari'] },
    },
  ],
})
