import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from './hair-cards-page.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' orbits two layered heads and preserves the solid silhouette under wisps', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./hair-cards-page.ts', import.meta.url))
    const result = await run<typeof Fixture, 'hairCards'>(page, 'hairCards', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    for (const look of result.results) {
      expect(look.layouts).toEqual(['11,12', '11,12,21,22', '21,22,11,12'])
      expect(look.skipped).toMatchObject({ skipped: true, reason: 'no late draw', draws: 0 })
      expect(look.drawn.draws).toBeGreaterThan(0)
      expect(look).toMatchObject({ owners: true, depth: true, shadows: true, outline: true })
      expect(look.picks[0]?.id).toBe('1')
      expect(look.picks[1]).toEqual(look.picks[0])
      expect(look.ink).toEqual([16, 15, 32])
      expect(look.through[2]!).toBeGreaterThan(look.ink[2]! + 20)
      expect(look.through[2]!).toBeLessThan(look.centre[2]! - 20)
      expect(look.through[0]!).toBeLessThan(look.inside[0]! - 20)
      expect(Math.abs(look.rim[0]! - look.outside[0]!)).toBeLessThan(20)
      expect(Math.abs(look.edgeAlpha)).toBeLessThan(0.05)
    }
  })
