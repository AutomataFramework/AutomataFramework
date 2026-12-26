import { expected } from '../shading/expected.ts'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from './fixture.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test.setTimeout(240000)
for (const api of ['webgpu', 'webgl2'] as const)
  test('A-25k a lit sprite matches a wall in Vintage and Modern on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./fixture.ts', import.meta.url))
    const result = await run<typeof Fixture, 'walls'>(page, 'walls', api)
    expect(errors.slice(0, 3)).toEqual([])
    expect(result.api).toBe(api)
    for (const { look, wall, sprite } of result.rows) {
      expect(wall.id).toBe(7)
      expect(sprite.id).toBe(15)
      expect(Math.max(...wall.samples)).toBeGreaterThan(20)
      for (const [index, value] of sprite.samples.entries())
        expect.soft(Math.abs(value - wall.samples[index]!), look).toBeLessThanOrEqual(2)
    }
  })

for (const api of ['webgpu', 'webgl2'] as const) {
  test('A-25k all three billboard modes keep hard texels from three cameras on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./fixture.ts', import.meta.url))
    const poses = await run<typeof Fixture, 'corners'>(page, 'corners', api)
    expect(errors.slice(0, 3)).toEqual([])
    expect(poses).toHaveLength(9)
    for (const pose of poses) {
      expect(pose.colours).toEqual(['173,46,91', '23,187,67'])
      expect(Math.max(...pose.errors), JSON.stringify(pose)).toBeLessThan(2)
    }
  })
  test('A-25k Vintage sorts same-atlas sprites across glass by layer and order on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./fixture.ts', import.meta.url))
    const result = await run<typeof Fixture, 'glassPane'>(page, 'glassPane', api)
    expect(errors).toEqual([])
    expect(result.reference).not.toEqual(result.behind)
    expect.soft(result.byLayer).toEqual(result.reference)
    expect.soft(result.byOrder).toEqual(result.reference)
  })
  test('A-25k cutouts, shadows, picking, layers and raw depth on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./fixture.ts', import.meta.url))
    const rows = await run<typeof Fixture, 'pixels'>(page, 'pixels', api)
    expect(errors.slice(0, 3)).toEqual([])
    for (const {
      look,
      empty,
      behind,
      front,
      mask,
      unlit,
      bright,
      dark,
      blend,
      layered,
      glass,
      ink,
      batch,
      shadowed,
      reversed,
      open,
    } of rows) {
      expect.soft(behind, look).toEqual(empty)
      expect.soft(front.pixel, look).toEqual([173, 46, 91])
      for (const [channel, value] of glass.pixel.entries())
        expect.soft(Math.abs(value - [98, 116.5, 79][channel]!), look).toBeLessThanOrEqual(1)
      expect.soft(ink.pixel, look).toEqual([0, 46, 0])
      expect.soft(layered.pixel, look).toEqual(blend.pixel)
      expect.soft(mask.owners, look).toEqual([513, 42])
      for (const draw of [blend, front]) {
        expect.soft(draw.owners, look).toEqual(empty.owners)
        expect.soft(draw.depth, look).toEqual(empty.depth)
        expect.soft(draw.shadow, look).toEqual(empty.shadow)
      }
      expect.soft(bright.pixel[0]!, look).toBeGreaterThan(dark.pixel[0]!)
      const reference = expected(look, 1)
      for (const [index, value] of unlit.pixel.entries())
        expect.soft(Math.abs(value - reference[index]!), look).toBeLessThanOrEqual(2)
      expect.soft(batch.draws, look).toBe(1)
      expect.soft(batch.count, look).toBe(101)
      expect.soft(blend.pixel[1]!, look).toBeGreaterThan(blend.pixel[0]!)
      if (look === 'plain') continue
      expect.soft(shadowed.shadow, look).toBe(1)
      expect.soft(open.shadow, look).toBe(0)
      expect.soft(shadowed.sides[0]![0]!, look).toBeLessThan(reversed.sides[0]![0]!)
      expect.soft(reversed.sides[1]![0]!, look).toBeLessThan(shadowed.sides[1]![0]!)
    }
  })
}

for (const api of ['webgpu', 'webgl2'] as const)
  test('A-26 orthographic boxes, splats and all three billboards keep their pixel size on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./orthographic.ts', import.meta.url))
    const rows = await run<typeof import('./orthographic.ts'), 'parallel'>(page, 'parallel', api)
    expect(errors.slice(0, 3)).toEqual([])
    for (const row of rows) {
      expect(row.near, row.look).toEqual(row.far)
      expect(Math.min(...row.near.flat()), JSON.stringify(row)).toBeGreaterThan(2)
    }
  })
