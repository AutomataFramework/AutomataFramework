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
  const canvas = page.locator('canvas')
  // Headless browsers can decline pointer lock. Keep the click and movement on the real canvas.
  await canvas.evaluate((target) => {
    function lock(active: boolean) {
      Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: active ? target : null })
      document.dispatchEvent(new Event('pointerlockchange'))
    }
    target.requestPointerLock = async () => lock(true)
    document.exitPointerLock = () => lock(false)
  })
  await expect(page.locator('#move')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#look')).toBeInViewport({ ratio: 1 })
  await page.locator('#move').click()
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
  const yaw = (seconds: number) => page.evaluate(async (time) => (await window.orbitFrame(time)).yaw, seconds)
  const stopped = await yaw(3.3)
  const touch = (type: string, clientX: number) =>
    canvas.dispatchEvent(type, { pointerType: 'touch', pointerId: 5, clientX, clientY: 150 })
  await touch('pointerdown', 80)
  await touch('pointermove', 130)
  await touch('pointerup', 130)
  expect(await yaw(3.4)).toBeGreaterThan(stopped)
  const settledAfterDrag = await yaw(3.9)
  const locked = () => page.evaluate(() => !!document.pointerLockElement)
  expect(await locked()).toBe(false)
  await page.mouse.move(80, 150)
  await page.mouse.move(130, 150)
  expect(await yaw(4.0)).toBe(settledAfterDrag)
  await canvas.click()
  await page.waitForFunction(() => !!document.pointerLockElement)
  const move = () => canvas.dispatchEvent('mousemove', { movementX: 40, movementY: 0 })
  await move()
  expect(await yaw(4.1)).toBeGreaterThan(settledAfterDrag)
  const settledAfterMouse = await yaw(4.6)
  await page.keyboard.press('Escape')
  expect(await locked()).toBe(false)
  await move()
  await page.mouse.move(80, 150)
  expect(await yaw(4.7)).toBe(settledAfterMouse)
  await canvas.evaluate((target) => {
    for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup'])
      target.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 6, clientX: 120, clientY: 150 }),
      )
  })
  expect(Math.abs(await yaw(5.1))).toBeCloseTo(180)
})
