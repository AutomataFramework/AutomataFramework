import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

test('CAM-72 circle the capsule', async ({ page }, info) => {
  const folder = join(import.meta.dirname, '../fixtures/orbit-room')
  const code = await bundle(join(folder, 'browser.ts'))
  await page.route('http://localhost/**', (route) =>
    route.request().url().endsWith('/main.js')
      ? route.fulfill({ contentType: 'text/javascript', body: code })
      : route.fulfill({ contentType: 'text/html', body: readFileSync(join(folder, 'index.html'), 'utf8') }),
  )
  await page.goto('http://localhost/?frames')
  await page.waitForFunction(() => !!window.orbitFrame)
  expect((await page.evaluate(() => window.orbitFrame(0))).middle).toBe(7)
  const stick = (await page.locator('#look').boundingBox())!
  await page.mouse.move(stick.x + stick.width - 2, stick.y + stick.height / 2)
  await page.mouse.down()
  async function capture(seconds: number) {
    const frame = await page.evaluate((time) => window.orbitFrame(time), seconds)
    const body = await page.screenshot()
    await info.attach(seconds + 's', { body, contentType: 'image/png' })
    return { frame, body }
  }
  const early = await capture(0.5)
  const late = await capture(3)
  expect(early.frame.yaw).toBeGreaterThan(30)
  expect(late.frame.yaw).toBeLessThan(0)
  expect(late.frame.middle).toBe(7)
  expect(late.body.equals(early.body)).toBe(false)
  await page.mouse.up()
  await page.mouse.move(50, 150)
  const stopped = await capture(3.3)
  await page.mouse.down()
  await page.mouse.move(150, 150)
  await page.mouse.up()
  const dragged = await capture(3.4)
  expect(dragged.frame.yaw).toBeGreaterThan(stopped.frame.yaw)
  await page.mouse.move(150, 150)
  await page.mouse.move(50, 150)
  expect((await capture(3.5)).frame.yaw).toBeLessThan(dragged.frame.yaw)
})
