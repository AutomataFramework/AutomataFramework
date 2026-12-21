import { start } from '../../camera/start.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { buildCapsule } from '../../../../scripts/preview.ts'
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
test('RST-67 and RST-68 jump leaves the deck and lands again', async ({ page }, info) => {
  const folder = info.outputPath('capsule')
  await buildCapsule(folder)
  await page.route('http://localhost/capsule/**', (r) =>
    r.fulfill({ path: join(folder, new URL(r.request().url()).pathname.slice(9) || 'index.html') }),
  )
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await page.goto('http://localhost/capsule/')
  await start(page)
  type Host = typeof globalThis & { __automata3D: { position(): { y: number } } }
  await page.waitForFunction(() => !!(globalThis as Host)['__automata3D'])
  await page.keyboard.down('Space')
  await page.waitForFunction(() => (globalThis as Host)['__automata3D'].position().y > 0.25)
  await page.keyboard.up('Space')
  await expect
    .poll(() => page.evaluate(() => (globalThis as Host)['__automata3D'].position().y), { timeout: 20000 })
    .toBeLessThan(0.05)
})
