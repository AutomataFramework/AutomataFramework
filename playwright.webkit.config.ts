import { defineConfig } from '@playwright/test'
import config from './playwright.config.ts'

export default defineConfig({
  ...config,
  projects: [
    {
      name: 'webkit-3d',
      testMatch: '**/examples-3d/world/tests/sustained.spec.ts',
      grep: /sustained play/,
      use: { browserName: 'webkit' },
    },
  ],
})
