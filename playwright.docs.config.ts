import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Documentation screenshots: `npm run build && npm run docs:screenshots`. Not part of the regular E2E run.
export default defineConfig({
  ...base,
  testDir: './e2e/docs',
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: { ...base.use, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce' },
});
