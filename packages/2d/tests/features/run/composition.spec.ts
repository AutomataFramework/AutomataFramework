import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Checks from '../../lib/composition.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  test('A-25i groups fade once and water mirrors the copy before later draws on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/composition.ts', import.meta.url))
    const result = await run<typeof Checks, 'pictures'>(page, 'pictures', api)
    expect(errors).toEqual([])
    const blue = [0, 0, 255],
      purple = [128, 0, 128],
      green = [0, 255, 0]
    const first = { row: [purple, purple, purple, blue], mirror: purple, edge: blue, crop: blue }
    expect(result).toEqual({
      api,
      first,
      second: { row: [green, green, green, green], mirror: purple, edge: blue, crop: green },
      restored: first,
      stable: true,
      baseline: result.baseline,
      end: result.baseline,
      unchanged: true,
    })
  })
