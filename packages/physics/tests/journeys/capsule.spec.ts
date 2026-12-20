import type { CourseFrame } from '../fixtures/capsule-course/browser.ts'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

test('PHY-41 walk and jump by stick and replay the capsule course', async ({ page }, info) => {
  const folder = join(import.meta.dirname, '../fixtures/capsule-course')
  const code = await bundle(join(folder, 'browser.ts'))
  await page.route('http://localhost/**', (route) =>
    route.request().url().endsWith('/main.js')
      ? route.fulfill({ contentType: 'text/javascript', body: code })
      : route.fulfill({ contentType: 'text/html', body: readFileSync(join(folder, 'index.html'), 'utf8') }),
  )
  await page.goto('http://localhost/?frames')
  await page.waitForFunction(() => !!window.courseFrame)
  const visible = await page.evaluate(() => {
    const view = window.visualViewport!
    return [...document.querySelectorAll('button')].every((button) => {
      const bounds = button.getBoundingClientRect()
      return bounds.left >= view.offsetLeft && bounds.right <= view.offsetLeft + view.width
    })
  })
  expect(visible).toBe(true)
  const stick = await page.locator('#move').boundingBox()
  await page.mouse.move(stick!.x + stick!.width * 0.92, stick!.y + stick!.height / 2)
  await page.mouse.down()
  async function capture(seconds: number): Promise<CourseFrame> {
    const frame = await page.evaluate((time) => window.courseFrame(time), seconds)
    await info.attach(seconds + 's', { body: await page.screenshot(), contentType: 'image/png' })
    return frame
  }
  const walking = await capture(0.5)
  expect(walking.position.x).toBeGreaterThan(1)
  expect(walking.mark).toBeUndefined()
  await page.keyboard.down('Space')
  const jumping = await capture(1)
  expect(jumping.ringVisible).toBe(true)
  expect(jumping.position.y).toBeGreaterThan(2)
  expect(jumping.mark?.x).toBeCloseTo(jumping.position.x)
  expect(jumping.mark?.z).toBeCloseTo(jumping.position.z)
  expect(jumping.mark?.y).toBeCloseTo(0)
  await page.keyboard.up('Space')
  expect((await capture(3)).position.x).toBeGreaterThan(10)
  expect(await page.evaluate(() => window.courseReplay())).toBe(true)
})
