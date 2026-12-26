import { expected } from './expected.ts'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from './fixture.ts'

test.use({ launchOptions: renderLaunchOptions() })
for (const api of ['webgpu', 'webgl2'] as const)
  test('A-24e shading on boxes, skinned meshes and splats on ' + api, async ({ page }) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, new URL('./fixture.ts', import.meta.url))
    const results = await run<typeof Fixture, 'modes'>(page, 'modes', api)
    expect(errors.slice(0, 3)).toEqual([])
    for (const row of results) {
      expect.soft(row.lit, row.look).toEqual(row.before)
      for (const [index, pixel] of row.unlit.pixels.entries()) {
        const reference = expected(row.look, index)
        for (const [channel, value] of pixel.entries())
          expect.soft(Math.abs(value - reference[channel]!), row.look + ' ' + index).toBeLessThanOrEqual(2)
      }
      expect.soft(row.shaded, row.look).toEqual(row.open)
      if (row.look !== 'plain') expect.soft(row.shadowed[0]!, row.look).toBeLessThan(row.clear[0]!)
      expect.soft(row.extra).toBe(0)
      expect.soft(row.unlit.owners).toEqual([11, 12, 13])
      expect.soft(row.unlit.depth).toEqual(row.lit.depth)
      expect.soft(row.behind, row.look).toEqual(row.world)
      expect.soft(row.front.depth).toEqual(row.world.depth)
      expect.soft(row.front.owners).toEqual([57, 57, 57])
      expect.soft(row.front.pixels, row.look).toEqual(Array.from({ length: 3 }, () => [173, 46, 91]))
      expect.soft(row.counts, row.look).toEqual([
        { draws: 1, owners: 100 },
        { draws: 1, owners: 100 },
        { draws: 1, owners: 0 },
      ])
    }
  })

test('Modern High and Ultra preserve unlit colour beside an occluded corner on webgpu', async ({ page }) => {
  const errors = await openRenderPage(page, new URL('./fixture.ts', import.meta.url))
  const rows = await run<typeof Fixture, 'corners'>(page, 'corners', 'webgpu')
  expect(errors).toEqual([])
  for (const row of rows) {
    expect(row.api).toBe('webgpu')
    expect(row.scale).toBe(row.look === 'high' ? 0.5 : 1)
    expect.soft(row.unlit, row.look).toBeGreaterThan(0)
    expect.soft(row.darkened, row.look).toBeGreaterThan(0)
    expect.soft(row.changed, row.look).toBe(0)
  }
})
