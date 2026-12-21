import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import type { Outfits } from '../features/figure-live/outfits.ts'

declare global {
  interface Window {
    outfits: Outfits
  }
}
const draws = (mask: number, ...layers: number[]) => layers.map((layer) => ({ mask, layer }))
test.use({
  browserName: 'chromium',
  deviceScaleFactor: 1,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
for (const backend of ['webgl2', 'webgpu'])
  test('RST-103 and RST-108 a public pipeline draws only the selected layers on ' + backend, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.route('http://localhost/', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
    )
    await page.goto('http://localhost/')
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({
      type: 'module',
      content: await bundle(join(import.meta.dirname, '../features/figure-live/outfits.ts')),
    })
    await page.waitForFunction(() => !!window.outfits)
    const result = await page.evaluate(() => window.outfits())
    expect(result.backend).toBe(backend)
    expect(result.full).toEqual(draws(2 ** 31 + 3, 0, 1, 31))
    expect(result.left).toEqual(draws(3, 0, 1))
    expect(result.pair).toEqual([...draws(3, 0, 1), ...draws(2 ** 31 + 1, 0, 31)])
    for (const pixels of result.pixels) expect(pixels).toBeGreaterThan(50)
    expect(result.hidden).toBe(true)
    expect(result.restored).toBe(true)
    expect(result.swapped).toBe(true)
    expect(result.together).toBe(true)
    expect(errors).toEqual([])
    expect(result.rejected).toEqual([true, true, true, true])
  })
