import { join } from 'node:path'
import { test, expect } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

test('PHY-53 return to the checkpoint and walk through the door', async ({ page }, info) => {
  const code = await bundle(join(import.meta.dirname, '../fixtures/play-room/browser.ts'))
  await page.route('http://localhost/**', (route) =>
    route.request().url().endsWith('main.js')
      ? route.fulfill({ contentType: 'text/javascript', body: code })
      : route.fulfill({
          contentType: 'text/html',
          body: '<meta name="viewport" content="width=device-width"><canvas width="360" height="300" style="max-width:100%"></canvas><script type="module" src="/main.js"></script>',
        }),
  )
  await page.goto('http://localhost/')
  await page.waitForFunction(() => !!window.playFrame)
  const capture = async (tick: number) => {
    const result = await page.evaluate((time) => window.playFrame(time), tick)
    const body = await page.screenshot()
    await info.attach(tick + ' ticks', { body, contentType: 'image/png' })
    return { result, body }
  }
  const first = await capture(30)
  expect(first.result.play.checkpoint).toBe('flag')
  expect(first.result.respawn.position2D).toEqual({ x: 0, y: 0 })
  expect((await page.evaluate(() => window.playFrame(110))).y).toBeLessThan(-1)
  const returned = await page.evaluate(() => {
    for (let tick = 111; tick <= 140; tick++) {
      const frame = window.playFrame(tick)
      if (frame.play.appearedAt >= 0) return frame
    }
    throw new Error('Player did not respawn by tick 140')
  })
  expect(returned.x).toBeCloseTo(0, 1)
  expect(returned.y).toBeCloseTo(1.1, 1)
  const last = await capture(180)
  expect(last.result.play.appearedAt).toBeGreaterThan(100)
  expect(last.result.door).toMatchObject({ to: 'cellar', arrive: 'stairs' })
  expect(last.body.equals(first.body)).toBe(false)
})
