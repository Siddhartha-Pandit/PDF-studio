import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  expect: {
    timeout: 15_000,
  },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  outputDir: './evidence/playwright-artifacts',
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: './reports/playwright-html' }],
  ],
  use: {
    trace: 'on',
    screenshot: 'on',
    video: 'on',
  },
});
