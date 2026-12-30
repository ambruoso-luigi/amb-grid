import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';
import rootConfig from '../playwright.config.js';

export default defineConfig({
  ...rootConfig,
  testDir: './tests',
  webServer: {
    command: 'node ./node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort',
    cwd: resolve(import.meta.dirname, '..'),
    url: 'http://127.0.0.1:5173/docs/it/',
    reuseExistingServer: !process.env.CI,
    timeout: 120000
  }
});
