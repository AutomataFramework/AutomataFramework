import { defineConfig } from '@playwright/test'

process.env.G4A = '1'
export default defineConfig({
  testMatch: '**/compare.experiment.ts',
  timeout: 120_000,
  reporter: 'list',
  projects: ['chromium', 'webkit'].map((name) => ({
    name,
    use: { browserName: name as 'chromium' | 'webkit', deviceScaleFactor: 1 },
  })),
})
