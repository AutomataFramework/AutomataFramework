import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

test('CAM-124 walk from yard through hall to room', async ({ page }, info) => {
  const folder = join(import.meta.dirname, '../fixtures/three-cameras')
  const code = await bundle(join(folder, 'browser.ts'))
  await page.route('http://localhost/**', (route) =>
    route.request().url().endsWith('/main.js')
      ? route.fulfill({ contentType: 'text/javascript', body: code })
      : route.fulfill({ contentType: 'text/html', body: readFileSync(join(folder, 'index.html'), 'utf8') }),
  )
  await page.goto('http://localhost/?frames')
  await page.waitForFunction(() => !!window.walkFrame)
  await expect(page.locator('#move')).toBeInViewport()
  await expect(page.locator('#look')).toBeInViewport()
  await page.keyboard.down('d')
  const frame = (tick: number) => page.evaluate((time) => window.walkFrame(time), tick)
  expect((await frame(30)).active).toBe('yard')
  const early = await page.screenshot()
  const start = await page.evaluate(() => window.walkFrame(120, true))
  expect(start).toMatchObject({ active: 'hall', blend: 1 })
  async function capture(name: string, offset: number) {
    const shot = await frame(start.tick + offset)
    expect(shot.blend).toBe(offset === 35 ? 0 : offset + 1)
    const body = await page.screenshot({ path: info.outputPath('cameras-' + info.project.name + '-' + name + '.png') })
    await info.attach(name, { body, contentType: 'image/png' })
  }
  await capture('start', 0)
  await capture('middle', 17)
  await capture('end', 35)
  expect((await frame(180)).active).toBe('hall')
  expect((await page.screenshot()).equals(early)).toBe(false)
  expect((await frame(280)).active).toBe('room')
  await page.keyboard.up('d')
})
