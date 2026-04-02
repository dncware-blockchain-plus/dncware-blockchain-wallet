// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

// @ts-check
const { defineConfig, devices } = require('@playwright/test');

// npm / npx injects npm_config_proxy from .npmrc into child env.
// Playwright's internal proxy-from-env reads it and routes the
// webServer health-check through a corporate proxy, which cannot
// reach 127.0.0.1 and returns HTTP 503.  Bypass for localhost.
if (!process.env.NO_PROXY) {
  process.env.NO_PROXY = '127.0.0.1,localhost';
}

/**
 * Playwright configuration aligned with the wallet application.
 * Tests will live in tests/e2e once implemented.
 */
module.exports = defineConfig({
  testDir: './tests/e2e',
  timeout: 120_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:8001',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    acceptDownloads: true,
  },
  projects: [
    {
      name: 'setup',
      testMatch: /initialize\.smoke\.spec\.js/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'chromium',
      dependencies: ['setup'],
      testIgnore: /initialize\.smoke\.spec\.js/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm start',
    url: 'http://localhost:8001',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
