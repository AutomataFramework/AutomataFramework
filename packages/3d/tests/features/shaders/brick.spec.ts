import { test, expect } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Checks from './brick-page.ts'

const worn = (wear: number, grime: number) => 0.8 * (1 - wear * (0.52 - grime) * 0.47) - 0.03 * wear
test.use({ launchOptions: renderLaunchOptions() })
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' brick mortar keeps its colour under both lights', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./brick-page.ts', import.meta.url))
    await page.route('https://render.test/brick.*.png', (route) => {
      const name = new URL(route.request().url()).pathname.slice(1)
      return route.fulfill({ path: fileURLToPath(new URL('../../../presets/textures/' + name, import.meta.url)) })
    })
    const results = await run<typeof Checks, 'brickWall'>(page, 'brickWall', api)
    const samples = await run<typeof Checks, 'maskSamples'>(page, 'maskSamples', api)
    const expected = [0.8, 0.2, 0.2, worn(1, 0), worn(2, 0), worn(2, 0.5)]
    for (const [index, value] of expected.entries()) expect(samples[index]![0]).toBeCloseTo(value, 5)
    expect(errors).toEqual([])
    for (const result of Object.values(results)) {
      expect(result.joints).toBe(1024)
      expect(result.mortar, JSON.stringify(results)).toBeLessThanOrEqual(1)
      expect(result.body).toBeGreaterThan(30000)
      expect(result.bound, JSON.stringify(results)).toBeLessThanOrEqual(34)
      expect(result.mean).toBeLessThan(3)
    }
  })
