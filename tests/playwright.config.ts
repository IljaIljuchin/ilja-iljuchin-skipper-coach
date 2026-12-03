import { defineConfig, devices } from '@playwright/test';

// BASE_URL is the deployment to test (set by GitHub Actions from the Vercel
// deployment). VERCEL_BYPASS lets the tests open protected preview deployments.
export default defineConfig({
  testDir: './e2e',
  // Previews have their own voyage data: copy the public voyage facts from production first.
  globalSetup: './global-setup.ts',
  timeout: 30_000,
  // Approved screenshots live in e2e/__screenshots__/<project>/; SNAPSHOT_DIR
  // redirects them, so CI can save fresh screenshots without touching the baselines.
  snapshotPathTemplate: `${process.env.SNAPSHOT_DIR || '{testDir}/__screenshots__'}/{projectName}/{arg}{ext}`,
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide' },
  },
  retries: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:8765',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
