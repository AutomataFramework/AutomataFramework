import { test, expect } from '@playwright/test'
import { chromium3DLaunchOptions } from '../../../../../tests/lib/chromium-3d.ts'
import { loadShaders, openShaderPage } from '../../../../../scripts/shaders/page.ts'
import type * as Fixture from './sorted-page.ts'

test.use({ launchOptions: chromium3DLaunchOptions() })
for (const backend of ['webgpu', 'webgl2']) {
  test(`sorted splat colours, hysteresis and buffer writes on ${backend}`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await openShaderPage(page)
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const fixture = await loadShaders<typeof Fixture>(page, 'packages/3d/tests/features/splat-surface/sorted-page.ts')
    const result = await fixture.evaluate(({ exercise }) => exercise())
    expect(errors).toEqual([])
    expect(result).toMatchObject({
      backend,
      registered: 2 * (16 + 8) * 4,
      stable: true,
      walk: 1,
      moved: true,
      turns: [0, 1],
      resort: 1,
      passes: 2,
      upload: 65536,
      largeWrites: [65536],
    })
    for (const [i, sample] of result.sides.entries()) {
      const front = i < 3 || i >= 9
      expect(sample.owner).toBe(0)
      expect(sample.depth).toBeCloseTo(1)
      expect(front ? sample.red : sample.blue).toBeGreaterThan(110)
      expect(front ? sample.blue : sample.red).toBeGreaterThan(54)
      expect(front ? sample.blue : sample.red).toBeLessThan(75)
    }
    for (const fallback of [result.low, result.over]) {
      expect(fallback.sorts).toBe(0)
      expect(fallback.passes).toBe(1)
      expect(fallback.cell).toBe(8)
      expect(fallback.pixels).toBeGreaterThan(0)
      expect(fallback.lowered).toEqual(['translucentSplats'])
    }
  })
}
