import { defineConfig } from '@playwright/test'

export default defineConfig({
  testMatch: 'board.pw.ts',
  workers: 1,
  timeout: 180000,
  reporter: 'list',
})
