import { test, expect } from '@playwright/test'
import { openRenderPage, run, renderLaunchOptions } from '../../../../core/tests/lib/render-page.ts'
import type * as Cards from '../../../../../tests/looks/cards.ts'
test.use({ deviceScaleFactor: 1, launchOptions: renderLaunchOptions() })
for (const [api, tone, title] of [
  ['webgpu', 'forward', 'S29 cards cross a forward-toned world on webgpu'],
  ['webgpu', 'post', 'S29 cards cross a post-toned world on webgpu'],
  ['webgl2', 'forward', 'S29 cards cross a forward-toned world on webgl2'],
  ['webgl2', 'post', 'S29 cards cross a post-toned world on webgl2'],
] as const)
  test(title, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../../../../tests/looks/cards.ts', import.meta.url))
    const result = await run<typeof Cards, typeof tone>(page, tone, api)
    const raw = tone === 'post' ? 'rawPost' : 'rawForward'
    expect(await run<typeof Cards, typeof raw>(page, raw, api)).toEqual([173, 46, 91, 255])
    expect(errors).toEqual([])
    expect(result.display).toBe(64)
    expect(result.depth).toBe(tone === 'post' ? 32 : 64)
    expect(result.covered).toEqual(result.world)
    expect(result.card).toEqual([173, 46, 91, 255])
    expect(result.card).not.toEqual(result.world)
  })
