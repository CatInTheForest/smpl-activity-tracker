import { defineConfig, devices } from '@playwright/test';

const PORT = 4321;

/**
 * Functional tests run against the real production build in a real browser.
 * Dev-mode-only regressions (StrictMode double effects) are covered by the
 * Vitest suite, which renders inside StrictMode.
 */
export default defineConfig({
  testDir: './e2e',
  // Everything a run leaves behind goes to one ignored folder, so the project
  // root only ever shows files that belong in the repository.
  outputDir: './.scratch/test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI
    ? 'line'
    : [['list'], ['html', { outputFolder: './.scratch/playwright-report', open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
