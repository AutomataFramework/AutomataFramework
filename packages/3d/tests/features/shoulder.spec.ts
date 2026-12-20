import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

test('CAM-26 walk the camera yard', async ({ page }, info) => {
  const folder = join(import.meta.dirname, '../fixtures/camera-yard')
  const code = await bundle(join(folder, 'browser.ts'))
  await page.route('http://localhost/**', (route) =>
    route.request().url().endsWith('/main.js')
      ? route.fulfill({ contentType: 'text/javascript', body: code })
      : route.fulfill({ contentType: 'text/html', body: readFileSync(join(folder, 'index.html'), 'utf8') }),
  )
  await page.goto('http://localhost/?frames')
  await page.waitForFunction(() => !!window.yardFrame)
  const wall = await page.evaluate(() => window.yardFrame(0))
  expect(wall.tier).toBe('near')
  expect(wall.middle).toBe(7)
  const stick = (await page.locator('#move').boundingBox())!
  await page.mouse.move(stick.x + stick.width / 2, stick.y + 2)
  await page.mouse.down()
  async function capture(seconds: number) {
    const frame = await page.evaluate((time) => window.yardFrame(time), seconds)
    const body = await page.screenshot()
    await info.attach(seconds + 's', { body, contentType: 'image/png' })
    return { frame, body }
  }
  const early = await capture(0.5)
  const late = await capture(3)
  expect(early.frame.z).toBeLessThan(wall.z - 1)
  expect(late.frame.z).toBeLessThan(early.frame.z - 8)
  expect(late.frame.pivot).toBeLessThan(early.frame.pivot - 8)
  expect(late.body.equals(early.body)).toBe(false)
})
