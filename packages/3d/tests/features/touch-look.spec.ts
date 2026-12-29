import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

test.beforeEach(async ({ page }) => {
  const folder = join(import.meta.dirname, '../fixtures/camera-yard')
  const code = await bundle(join(folder, 'browser.ts'))
  await page.route('http://localhost/**', (route) =>
    route.request().url().endsWith('/main.js')
      ? route.fulfill({ contentType: 'text/javascript', body: code })
      : route.fulfill({ contentType: 'text/html', body: readFileSync(join(folder, 'index.html'), 'utf8') }),
  )
  await page.goto('http://localhost/?frames')
  await page.waitForFunction(() => !!window.yardFrame)
})

function camera() {
  const { fieldOfView, yaw, facing } = window['__automata3D'] as unknown as {
    fieldOfView: number
    yaw: number
    facing: number
  }
  return { fieldOfView, yaw, facing }
}

test('CAM-31 touch look and recenter', async ({ page }, info) => {
  async function drag(selector: string) {
    const target = page.locator(selector)
    const box = (await target.boundingBox())!
    const send = (type: string, offset: number) =>
      target.dispatchEvent(type, {
        pointerType: 'touch',
        pointerId: 5,
        clientX: box.x + box.width / 2 + offset,
        clientY: box.y + box.height / 2,
      })
    await send('pointerdown', 0)
    await send('pointermove', 80)
    return () => send('pointerup', 80)
  }
  const frame = (seconds: number) => page.evaluate((time) => window.yardFrame(time), seconds)
  const initial = await page.evaluate(camera)
  const releaseStick = await drag('#move')
  await frame(0.1)
  await releaseStick()
  const moving = await page.evaluate(camera)
  expect(moving.facing).not.toBe(initial.facing)
  expect(moving.yaw).toBe(initial.yaw)
  const releasePicture = await drag('canvas')
  await releasePicture()
  await frame(0.2)
  expect((await page.evaluate(camera)).yaw).not.toBe(initial.yaw)
  await info.attach('turned', { body: await page.screenshot(), contentType: 'image/png' })
  await frame(0.7)
  await page.locator('canvas').evaluate((canvas) => {
    for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup'])
      canvas.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 6, clientX: 160, clientY: 200 }),
      )
  })
  await frame(1.1)
  const centered = await page.evaluate(camera)
  expect(centered.yaw).toBeCloseTo(centered.facing)
  await info.attach('centered', { body: await page.screenshot(), contentType: 'image/png' })
})

test('CAM-32 Less motion during a sprint', async ({ page }) => {
  const motion = (level: 0 | 2) =>
    page.evaluate((value) => (window['__automata3D'] as unknown as { motion(level: 0 | 2): void }).motion(value), level)
  const initial = (await page.evaluate(camera)).fieldOfView
  await motion(2)
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('w')
  await page.evaluate(() => window.yardFrame(0.6))
  expect((await page.evaluate(camera)).fieldOfView).toBe(initial)
  await motion(0)
  await page.evaluate(() => window.yardFrame(1))
  expect((await page.evaluate(camera)).fieldOfView).toBeGreaterThan(initial)
})
