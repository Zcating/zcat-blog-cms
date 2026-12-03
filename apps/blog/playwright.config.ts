import { defineConfig, devices } from '@playwright/test';

import {
  BLOG_PORT,
  BLOG_URL,
  MOCK_BACKEND_API_URL,
  MOCK_BACKEND_PORT,
} from './e2e/e2e-ports';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: [['html', { open: 'never' }], ['line']],
  use: {
    baseURL: BLOG_URL,
    trace: 'on-first-retry',
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], timezoneId: 'Asia/Shanghai' },
    },
  ],
  webServer: [
    {
      command: 'pnpm exec tsx ./e2e/mock-backend.ts',
      url: `${MOCK_BACKEND_API_URL}/health`,
      env: { E2E_MOCK_BACKEND_PORT: String(MOCK_BACKEND_PORT) },
      reuseExistingServer: false,
      timeout: 120000,
    },
    {
      command: 'node .output/server/index.mjs',
      url: `${BLOG_URL}/toolbox`,
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        PORT: String(BLOG_PORT),
        BACKEND_API_URL: MOCK_BACKEND_API_URL,
        BLOG_SITE_URL: BLOG_URL,
      },
    },
  ],
});
