import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Proof from '../../lib/ground-depth.ts'

test.describe.configure({ mode: 'parallel' })
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

for (const api of ['webgpu', 'webgl2'] as const) {
  test('RL-4 a slot keeps the stronger shadow in either draw order on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/ground-depth.ts', import.meta.url))
    const result = await run<typeof Proof, 'overlap'>(page, 'overlap', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    const row = [0, 0, 0, 51, 0, 0, 0, 89, 0, 0, 0, 89]
    expect(result.rows).toEqual([row, row])
  })
}
