import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from './fixture.ts'

test.use({ launchOptions: renderLaunchOptions() })
for (const api of ['webgpu', 'webgl2'] as const)
  test('A-25k a lit sprite matches a wall in Vintage and Modern on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./fixture.ts', import.meta.url))
    const result = await run<typeof Fixture, 'walls'>(page, 'walls', api)
    expect(errors.slice(0, 3)).toEqual([])
    expect(result.api).toBe(api)
    for (const { look, wall, sprite } of result.rows) {
      expect(wall.id).toBe(7)
      expect(sprite.id).toBe(15)
      expect(Math.max(...wall.samples)).toBeGreaterThan(20)
      for (const [index, value] of sprite.samples.entries())
        expect.soft(Math.abs(value - wall.samples[index]!), look).toBeLessThanOrEqual(2)
    }
  })
