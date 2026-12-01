// WebGPU on: Chromium's own software WebGPU (SwiftShader), which CI's browser has behind this flag. Headless Chromium
// shows nothing from a WebGPU canvas in a screenshot (a bare WebGPU page that clears to red shows white too), so this
// checks the choice and that the game draws its shape each frame; the pictures are checked on WebGL.
import { expect, test } from '@playwright/test'
import { openRunPage } from './run-page.ts'

test.use({
  launchOptions: {
    args: ['--enable-unsafe-webgpu'],
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
  },
})

test('with WebGPU on, the game draws with WebGPU, and keeps drawing its shape', async ({ page }) => {
  await openRunPage(page)
  await page.evaluate(() => (window.games = [window.runGame()]))
  await page.waitForFunction(() => window.games[0]?.ready)
  const first = await page.evaluate(() => window.games[0]?.stats())
  expect(first?.renderer).toBe('webgpu')
  await page.waitForFunction((ticks) => (window.games[0]?.stats().ticks ?? 0) > ticks + 10, first?.ticks ?? 0)
  expect((await page.evaluate(() => window.games[0]?.stats()))?.calls).toEqual({ rect: 1 })
})
