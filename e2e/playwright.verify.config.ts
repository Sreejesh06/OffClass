import { chromium, defineConfig, devices } from '@playwright/test';
import fs from 'fs';

const hasBundledChromium = fs.existsSync(chromium.executablePath());
const hasSystemChrome =
  process.platform === 'darwin' &&
  fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');

export default defineConfig({
  testDir: './tests',
  testMatch: /verify\.spec\.ts/,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'list',

  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(!hasBundledChromium && hasSystemChrome ? { channel: 'chrome' as const } : {}),
      },
    },
  ],

  webServer: {
    command: 'pnpm --filter client exec vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60 * 1000,
  },
});
