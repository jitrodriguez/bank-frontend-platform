import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5173';
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: {
    baseURL,
    ...(process.env.PLAYWRIGHT_CHANNEL
      ? { channel: process.env.PLAYWRIGHT_CHANNEL }
      : {}),
  },
  webServer: [
    {
      command: 'pnpm --filter @bank/mfe-accounts preview',
      url: 'http://127.0.0.1:5174/remoteEntry.js',
      reuseExistingServer: false,
    },
    {
      command: 'pnpm --filter @bank/mfe-movements preview',
      url: 'http://127.0.0.1:5175/remoteEntry.js',
      reuseExistingServer: false,
    },
    { command: 'pnpm run preview', url: baseURL, reuseExistingServer: false },
  ],
});
