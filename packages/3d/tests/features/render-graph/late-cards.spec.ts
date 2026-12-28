import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from './late-cards-page.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' blends a soft card over ink without outlining it or drawing through a wall', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./late-cards-page.ts', import.meta.url))
    const { backend, results } = await run<typeof Fixture, 'lateCards'>(page, 'lateCards', api)
    expect(errors).toEqual([])
    expect(backend).toBe(api)
    // At half resolution the card spans 36 pixels around column 24 of a 96-pixel target.
    expect(results.find((result) => result.scaledColumns)?.scaledColumns).toEqual([6, 41])
    for (const result of results) {
      const detail = JSON.stringify(result)
      const finish = result.names.indexOf('finish')
      expect(finish, detail).toBeGreaterThan(0)
      expect(result.names[finish + 1]).toBe('late-cards')
      if (result.name === 'hdr') expect(result.names[finish - 1]).toBe('composite')
      if (result.name === 'vintage') expect(result.names[finish + 2]).toBe('screen')
      expect(result.skipped).toMatchObject({ skipped: true, reason: 'no late draw', passes: 0, draws: 0 })
      expect(result.drawn.skipped).toBe(false)
      expect(result.drawn.draws).toBeGreaterThan(0)
      expect(result.ink, detail).toEqual([16, 15, 32])
      expect(result.through[2]!, detail).toBeGreaterThan(result.ink[2]! + 20)
      expect(result.through[2]!, detail).toBeLessThan(result.centre[2]! - 20)
      expect(result.through[0]!, detail).toBeLessThan(result.inside[0]! - 20)
      expect(result.rim[0]!, detail).toBeGreaterThan(50)
      expect(result, detail).toMatchObject({
        owners: true,
        depth: true,
        shadows: true,
        wall: true,
        stable: true,
        unchanged: true,
      })
      expect(result.pair[0]!, detail).toBeGreaterThan(result.swapped[0]! + 10)
      expect(result.swapped[2]!, detail).toBeGreaterThan(result.pair[2]! + 10)
    }
  })
