import { openRenderPage, run, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './probes.ts'
import { test, expect } from '@playwright/test'
test.use({ launchOptions: renderLaunchOptions() })
test('RST-54 cluster masks include distant words and reject non-intersecting lights', async ({ page }) => {
  const errors = await openRenderPage(page, new URL('./probes.ts', import.meta.url))
  const { masks, lowered, count } = await run<typeof Checks, 'masks'>(page, 'masks', 'webgpu')
  expect(errors).toEqual([])
  expect(count).toBe(240)
  expect(lowered).toEqual({ pass: 'lights', from: 256, to: 240, reason: 'The light of this look holds fewer lamps.' })
  expect(masks).toEqual([...Array(7).fill(0xffffffff), 0x7fff, ...Array(7).fill(0), 0x8000, ...Array(8).fill(0)])
})
