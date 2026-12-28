import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import type { ExerciseLive } from '../../../../tests/looks/figure-live.ts'
import { files } from '../features/figures/files.ts'

declare global {
  interface Window {
    exerciseLive: ExerciseLive
  }
}
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
for (const backend of ['webgl2', 'webgpu'])
  for (const look of ['plain', 'vintage', 'modern'])
    test(`RST-106 and RST-107 live figure and RST-105 region parity on ${backend} with ${look}`, async ({ page }) => {
      const data = files('mesh')
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      await page.route('http://localhost/**', (route) => {
        const path = new URL(route.request().url()).pathname.slice(1)
        if (!path) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
        return route.fulfill({ body: data.get(path)! })
      })
      await page.goto('http://localhost/')
      if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await page.addScriptTag({
        type: 'module',
        content: await bundle(join(import.meta.dirname, '../../../../tests/looks/figure-live.ts')),
      })
      await page.waitForFunction(() => !!window.exerciseLive)
      const result = await page.evaluate((name) => window.exerciseLive(name), look)
      expect(result.backend).toBe(backend)
      expect(result.refusals).toEqual([
        expect.stringMatching(/bird.*already/),
        expect.stringMatching(/hero.*already/),
        expect.stringMatching(/normals.*cloud/),
        expect.stringMatching(/RangeError.*bird.*9.*positions.*2/),
      ])
      // Three mesh corners, two splats, eight skin floats per point and a white texel.
      expect(result.registered).toBe((3 * (11 + 8) + 2 * (16 + 8)) * 4 + 4)
      const [left, right, lowerLeft, lowerRight] = result.original
      expect(left).toBeGreaterThan(10)
      expect(lowerLeft).toBeGreaterThan(10)
      expect([right, lowerRight]).toEqual([0, 0])
      expect(result.pending).toEqual({ uploads: 0, bytes: result.first.bytes, pixels: result.original })
      expect(result.moved[1]).toBeGreaterThan(10)
      expect(result.moved[3]).toBeGreaterThan(10)
      expect([result.moved[0], result.moved[2]]).toEqual([0, 0])
      expect(result.attributes[1]).toEqual(result.attributes[0])
      expect(result.first.rows).toBe(1)
      expect(result.next).toEqual({ rows: 1, uploads: 1, bytes: result.first.bytes })
      expect(result.steady).toEqual({ rows: 1, uploads: 0, bytes: result.first.bytes })
      expect(result.clipped[0]).toBeGreaterThan(0)
      expect(result.clipped[0]).toBeLessThan(left!)
      expect(result.clipped[2]).toBe(0)
      expect(result.restored[0]).toBe(0)
      expect(result.restored[2]).toBeGreaterThan(10)
      expect(result.rowCharges).toBe(1)
      expect(Math.abs(result.released)).toBeLessThanOrEqual(1024)
      expect(result.owners).toEqual([0, 28, 29])
      expect(result.identical).toEqual([true, true])
      expect(result.closed).toBe(0)
      expect(errors).toEqual([])
    })
