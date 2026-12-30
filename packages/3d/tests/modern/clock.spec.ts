import { expect, test } from '@playwright/test'
import { openRenderPage, run, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import { expectedDigest } from './clock-samples.ts'
import type * as Checks from './clock.ts'

test.use({ launchOptions: renderLaunchOptions() })
const fixture = new URL('./clock.ts', import.meta.url)

for (const api of ['webgl2', 'webgpu'] as const) {
  test(api + ' time of day moves the scattering sky from morning to noon to sunset', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const result = await run<typeof Checks, 'daylight'>(page, 'daylight', api)
    expect(errors).toEqual([])
    expect(result).toMatchObject({ api, sky: 'scattering', digest: expectedDigest })
    const { results } = result
    const first = results[0]!
    expect(first.memory.listeners).toBeGreaterThan(0)
    for (const [index, row] of results.entries()) {
      expect(row.memory).toEqual(first.memory)
      expect(row.time).toBe(6 + Math.floor(index / 2))
      expect(row.builds).toBe(index % 2 ? 0 : 1)
      expect(row.passes).toBe(index % 2 ? 0 : api === 'webgpu' ? 3 : 2)
      if (!index) continue
      const previous = results[index - 1]!
      if (index % 2) expect(row.hash).toBe(previous.hash)
      else {
        expect(row.hash).not.toBe(previous.hash)
        expect(row.direction.x).toBeGreaterThan(previous.direction.x)
        const { x, y, z } = previous.direction
        expect(x * row.direction.x + y * row.direction.y + z * row.direction.z).toBeGreaterThan(0.96)
      }
    }
    expect(results[12]!.zenith[2]!).toBeGreaterThan(first.zenith[2]! + 10)
    expect(results[12]!.zenith[2]!).toBeGreaterThan(results[24]!.zenith[2]! + 10)
  })
}
