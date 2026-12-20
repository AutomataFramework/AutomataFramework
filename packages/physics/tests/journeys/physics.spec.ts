import type { BoxFrame } from '../fixtures/falling-boxes/browser.ts'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

const folder = join(import.meta.dirname, '../fixtures/falling-boxes')
test('falling boxes settle on the floor and keep their owners', async ({ page }, info) => {
  const code = await bundle(join(folder, 'browser.ts'))
  await page.route('http://localhost/**', (route) =>
    route.request().url().endsWith('/main.js')
      ? route.fulfill({ contentType: 'text/javascript', body: code })
      : route.fulfill({ contentType: 'text/html', body: readFileSync(join(folder, 'index.html'), 'utf8') }),
  )
  await page.goto('http://localhost/?frames')
  await page.waitForFunction(() => !!window.boxFrame)
  async function capture(seconds: number): Promise<BoxFrame[]> {
    const boxes = await page.evaluate((time) => window.boxFrame(time), seconds)
    await info.attach(seconds + 's', { body: await page.screenshot(), contentType: 'image/png' })
    expect(boxes.map((box) => box.owner)).toEqual([4, 5, 6])
    return boxes
  }
  const falling = await capture(0.5)
  const settled = await capture(3)
  settled.forEach((box, index) => {
    expect(box.row).toBeGreaterThan(falling[index]!.row)
    expect(falling[index]!.speed).toBeLessThan(0)
    expect(box.speed).toBeCloseTo(0, 3)
  })
})
