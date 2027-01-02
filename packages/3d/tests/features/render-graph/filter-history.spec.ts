import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Filters from './filter-history.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' upscale filters sample the previous input until history resets', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./filter-history.ts', import.meta.url))
    const result = await run<typeof Filters, 'history'>(page, 'history', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.samples).toEqual([32, 32, 64, 128, 128].map((value) => [value, value]))
    expect(result.observed).toEqual(
      [1, 0, 0, 1, 0].flatMap((reset) => Array.from({ length: 2 }, () => [16, 8, 4, 2, reset])),
    )
    expect(result.remaining).toEqual({ textures: 0, buffers: 0 })
  })
