import { openRenderPage, run, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './probes.ts'
import { test, expect } from '@playwright/test'
test.use({ launchOptions: renderLaunchOptions() })
test('RST-51 white furnace keeps energy across the roughness sweep on WebGL2 and WebGPU', async ({ page }) => {
  const errors = await openRenderPage(page, new URL('./probes.ts', import.meta.url))
  const energy = [
    ...(await run<typeof Checks, 'energy'>(page, 'energy', 'webgl2')),
    ...(await run<typeof Checks, 'energy'>(page, 'energy', 'webgpu')),
  ]
  expect(errors).toEqual([])
  expect(energy).toHaveLength(40)
  for (const [i, value] of energy.entries()) expect(Math.abs(value - 1), 'sample ' + i).toBeLessThanOrEqual(0.02)
})
