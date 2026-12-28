import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from './photo-page.ts'

test.use({
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test.setTimeout(180000)
for (const api of ['webgpu', 'webgl2'] as const) {
  test('colourMatrix matches 1,000 seeded colours per preset and exposure on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./photo-page.ts', import.meta.url))
    const result = await run<typeof Fixture, 'colours'>(page, 'colours', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.errors).toHaveLength(12)
    expect(Math.max(...result.errors)).toBeLessThanOrEqual(1)
  })
  test('capture all six photo settings after palette snap in Plain, Vintage and Modern on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./photo-page.ts', import.meta.url))
    const result = await run<typeof Fixture, 'photographs'>(page, 'photographs', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.series.map((item) => item.look)).toEqual(['plain', 'vintage', 'modern'])
    for (const { look, fills, programs, ordinary, photos, brighter, darker, closed } of result.series) {
      expect(fills, look).toBe(true)
      expect(programs, look).toBe(0)
      const normal = { pixels: true, size: true, skipped: true, unchanged: true }
      expect(ordinary, look).toEqual(normal)
      expect(closed, look).toEqual(normal)
      expect(photos, look).toHaveLength(6)
      for (const [index, photo] of [...photos, brighter, darker].entries())
        expect(photo, look).toEqual({ ...normal, skipped: index === 0, focus: 'Depth of field arrives in M4B.6.' })
    }
  })
}
