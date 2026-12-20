import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { files } from '../fixtures/pose/files.ts'
import type { PoseDemo } from '../fixtures/pose/browser.ts'
declare global {
  interface Window {
    poseDemo: PoseDemo
  }
}
test.use({
  browserName: 'chromium',
  launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
})
test('PHY-91 plants both feet and reaches for the box', async ({ page }, info) => {
  const data = files()
  const fixture = join(import.meta.dirname, '../fixtures/pose')
  const script = await bundle(join(fixture, 'browser.ts'))
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('http://localhost/**', (route) => {
    const path = new URL(route.request().url()).pathname.slice(1)
    if (!path) return route.fulfill({ contentType: 'text/html', body: readFileSync(join(fixture, 'index.html')) })
    if (path === 'main.js') return route.fulfill({ contentType: 'text/javascript', body: script })
    const body = data.get(path)
    return body ? route.fulfill({ body }) : route.fulfill({ status: 404 })
  })
  await page.goto('http://localhost/?manual')
  await page.waitForFunction(() => typeof window.poseDemo === 'function')
  async function capture(ticks: number) {
    const frame = await page.evaluate((value) => window.poseDemo(value), ticks)
    expect(frame).toMatchObject({
      tick: ticks,
      visible: [true, true, true],
    })
    await expect(page.locator('canvas')).toBeVisible()
    await page.screenshot({
      path: join(process.env.POSE_SHOTS ?? info.outputDir, info.project.name + '-' + ticks + '.png'),
    })
    return frame
  }
  const start = await capture(30)
  const end = await capture(180)
  expect(Math.abs(end.boxCenter - start.boxCenter)).toBeGreaterThan(0.1)
  expect(end.handHeight - start.handHeight).toBeGreaterThan(1)
  expect(end.facingUp - start.facingUp).toBeGreaterThan(0.2)
  for (const [index, height] of start.feet.entries()) expect(end.feet[index]).toBeCloseTo(height, 2)
  expect(errors).toEqual([])
})
