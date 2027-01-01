import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './lightmap-filter-board.ts'

const transition = (values: number[]) =>
  values.filter((value) => value > values[0]! + 1 && value < values.at(-1)! - 1).length

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' smooths baked shadow edges in physical, retro and painted lighting', async ({ page }, info) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, new URL('./lightmap-filter-board.ts', import.meta.url))
    const result = await run<typeof Checks, 'board'>(page, 'board', api)
    expect(result.api).toBe(api)
    expect(errors).toEqual([])
    for (const [channel, byte] of [255, 128, 64].entries()) {
      const curve = result.samples.map((sample) => sample[channel]!)
      const peak = (8 * byte) / 255
      expect(curve.every((value) => Number.isFinite(value) && value > 0 && value <= peak + 0.001)).toBe(true)
      expect(curve.every((value, index) => !index || value >= curve[index - 1]! - 0.001)).toBe(true)
      // At adjacent texel centres a cubic B-spline gives the far side one sixth of the weight.
      for (const [index, weight] of [
        [12, 0],
        [28, 1 / 6],
        [32, 0.5],
        [36, 5 / 6],
        [52, 1],
      ] as const)
        expect(curve[index]!).toBeCloseTo((peak * (1 + 254 * weight)) / 255, 2)
    }
    for (const sample of result.single) {
      expect(sample.every((value) => Number.isFinite(value) && value >= 0)).toBe(true)
      expect(sample.slice(3)).toEqual(sample.slice(0, 3))
      for (const [channel, byte] of [255, 128, 64].entries())
        expect(sample[channel]!).toBeCloseTo((8 * byte * 16) / (255 * 255), 4)
    }
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const { lighting, filter, png, invalid } of result.frames) {
      expect(invalid, lighting + ' ' + filter).toBe(0)
      writeFileSync(join(directory, [api, lighting, filter].join('-') + '.png'), Buffer.from(png, 'base64'))
    }
    for (const lighting of ['physical', 'retro', 'painted']) {
      const [, constantLinear, constantCubic] = result.constant.filter((frame) => frame.lighting === lighting)
      expect(constantCubic!.invalid, lighting).toBe(0)
      expect(constantCubic!.png === constantLinear!.png, lighting + ' 1x1').toBe(true)
      if (lighting !== 'physical') {
        const [, linear, cubic] = result.physicalOnly.filter((frame) => frame.lighting === lighting)
        expect(cubic!.png === linear!.png, lighting + ' without an explicit atlas').toBe(true)
      }
      const [initial, linear, cubic] = result.frames.filter((frame) => frame.lighting === lighting)
      expect(initial!.png === linear!.png, lighting).toBe(true)
      const edge = cubic!.edge
      expect(edge.at(-1)! - edge[0]!, lighting).toBeGreaterThan(12)
      expect(
        edge.every((value, index) => !index || value >= edge[index - 1]! - 1),
        lighting,
      ).toBe(true)
      expect(
        edge.filter((value, index) => Math.abs(value - linear!.edge[index]!) >= 2).length,
        lighting,
      ).toBeGreaterThan(12)
      expect(transition(edge), lighting).toBeGreaterThan(transition(linear!.edge))
    }
  })
