import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './line-scale-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ' Vintage reduces lines with camera distance at constant GPU bytes', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./line-scale-page.ts', import.meta.url))
    const result = await run<typeof Checks, 'sweep'>(page, 'sweep', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.lines).toEqual([96, 96, 92, 88, 84, 78, 72, 66, 60, 56, 52, 48, 48])
    expect(result.bytes[0]).toBeGreaterThan(0)
    expect(new Set(result.bytes).size).toBe(1)
    expect(result.height).toBe(96)
    expect(result.maximum).toBe(1170)
    expect(result.shrunk).toBe(120)
    expect(result.contrast).toBeGreaterThan(2)
    expect(result.sameViewport).toBe(true)
    expect(result.sameFilter).toBe(true)
    const parity = { padded: [171, 96], left: true, right: true, bottom: true, ambient: 0, finished: 0 }
    expect(result.ink).toEqual(result.high)
    expect([result.high, result.ultra]).toEqual([
      { ...parity, size: [43, 24] },
      { ...parity, size: [85, 48] },
    ])
  })
}
