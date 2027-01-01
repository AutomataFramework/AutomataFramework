import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './lamp-faces.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./lamp-faces.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' shadows only receivers behind the blocker on each lamp face', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const pixels = await run<typeof Checks, 'lampFaces'>(page, 'lampFaces', api)
    expect(errors).toEqual([])
    expect(pixels).toEqual(Array.from({ length: 6 }, () => [255, 0, 255]).flat())
  })
