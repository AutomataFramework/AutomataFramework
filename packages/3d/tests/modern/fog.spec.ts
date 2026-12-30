import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openRenderPage, run, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './fog.ts'
import type * as Sky from './sky.ts'
import { rays, reference } from './fog-reference.ts'

test.use({ launchOptions: renderLaunchOptions() })
const fixture = new URL('./fog.ts', import.meta.url)
const shaders: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-1.snap', 'utf8'))
for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ' froxel fog off preserves all eleven original preset frames', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./sky.ts', import.meta.url))
    const frames = await run<typeof Sky, 'presets'>(page, 'presets', api)
    expect(errors).toEqual([])
    expect(frames).toHaveLength(11)
    for (const { id, original, gradient } of frames) expect(gradient, id).toBe(original)
  })
  test(api + ' froxel fog reads height and stabilizes across resize', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const values = await run<typeof Checks, 'formula'>(page, 'formula', api)
    for (const [index, [slope, base]] of rays.entries()) {
      const expected = reference(slope, base)
      for (const [column, value] of expected.entries()) expect(values[index]![column]).toBeCloseTo(value, 4)
    }
    const { results, lines } = await run<typeof Checks, 'capture'>(page, 'capture', api)
    expect(errors).toEqual([])
    expect(lines).toEqual(shaders.filter((line) => line.startsWith(api + ' | fog ')))
    const red = (index: number) => results[index]!.pixel[0]!
    expect(Math.abs(red(0) - red(2))).toBeGreaterThan(4)
    expect(results[0]!.memory.listeners).toBeGreaterThan(0)
    for (const [index, row] of results.entries()) {
      expect(row.passes).toBe(api === 'webgpu' ? 3 : 0)
      expect(row.pixel).toHaveLength(4)
      if (index % 2) expect(row.memory).toEqual(results[index - 1]!.memory)
      if (index >= 10) expect(Math.abs(red(index) - red(9))).toBeLessThanOrEqual(2)
    }
    expect(results.at(-1)!.memory).toEqual(results[0]!.memory)
    if (api === 'webgpu') {
      // The lamp is outside the wall's range. Only the fog between it and the camera can retain its light.
      expect(red(3)).toBeGreaterThan(red(4))
      expect(red(4)).toBeGreaterThan(red(6))
      expect(red(6)).toBeGreaterThan(red(8) + 5)
    } else expect(red(3)).toBe(red(6))
  })
}
test('webgpu froxel fog darkens below an off-axis sun blocker', async ({ page }) => {
  const errors = await openRenderPage(page, fixture)
  const pixels = await run<typeof Checks, 'shadow'>(page, 'shadow', 'webgpu')
  expect(errors).toEqual([])
  expect(pixels[0]![0]!).toBeGreaterThan(pixels[1]![0]! + 3)
})
