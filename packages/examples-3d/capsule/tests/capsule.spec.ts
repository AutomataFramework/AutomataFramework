import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import { start } from '../../camera/start.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { buildCapsule } from '../../../../scripts/preview.ts'
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: chromium3DLaunchOptions(),
})
test('RST-67 and RST-68 jump leaves the deck and lands again', async ({ page }, info) => {
  // Software rendering on a shared runner can take seconds a frame.
  test.setTimeout(120000)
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
  const pressed = await page.evaluate(() => window['__automata'].state().tick)
  await page.keyboard.down('Space')
  await page.waitForFunction(() => (globalThis as Host)['__automata3D'].position().y > 0.25)
  await page.keyboard.up('Space')
  // A slow frame still runs at most six ticks, so give the landing three seconds of game time, not of real time.
  const landing = await page.waitForFunction((last) => {
    const { y } = (globalThis as Host)['__automata3D'].position()
    return (y < 0.05 || window['__automata'].state().tick >= last) && { y }
  }, pressed + 180)
  expect(((await landing.jsonValue()) as { y: number }).y).toBeLessThan(0.05)
})
