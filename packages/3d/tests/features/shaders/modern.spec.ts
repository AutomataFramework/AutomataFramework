import { samples, numericReference } from './modern-numbers.ts'
import { forwardReference } from './modern-forward.ts'
import { surfaceReference } from './modern-water.ts'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import { clamp, down, screenReference, smooth } from './modern-screen.ts'
import type * as Checks from './modern-page.ts'
test.use({ launchOptions: renderLaunchOptions() })
const fixture = new URL('./modern-page.ts', import.meta.url)
function compare(name: string, actual: number[], expected: number[]) {
  expect(actual).toHaveLength(expected.length)
  const errors = expected.map((value, i) => Math.abs(value - actual[i]!))
  const worst = Math.max(...errors),
    i = errors.indexOf(worst)
  expect.soft(worst, name + ' channel ' + i + ' expected ' + expected[i] + ' got ' + actual[i]).toBeLessThanOrEqual(1)
}
for (const api of ['webgpu', 'webgl2'] as const) {
  test(
    api + ' Modern pond vertices, probe harmonics, studio light and horizontal fog match reference grids',
    async ({ page }) => {
      const errors = await openRenderPage(page, fixture)
      const actual = await run<typeof Checks, 'numbers'>(page, 'numbers', api)
      expect(errors).toEqual([])
      expect(actual).toHaveLength(samples.length)
      for (const [index, values] of samples.entries()) {
        const expected = numericReference(values.map(Math.fround))
        expect(actual[index]).toHaveLength(expected.length)
        for (const [channel, value] of expected.entries())
          expect(
            Math.abs(value - actual[index]![channel]!),
            'sample ' + index + ' channel ' + channel,
          ).toBeLessThanOrEqual(1 / 255)
      }
    },
  )
  test(api + ' Modern cascade blends, point shadows and contact pools match filtered depth', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const actual = await run<typeof Checks, 'shadows'>(page, 'shadows', api)
    expect(errors).toEqual([])
    const expected = [0, 1, 2, 3].flatMap((i) => {
      const radius = 0.69 + i * 0.25
      const edge = 1 - (i * 0.2) ** 2 - 0.12 ** 2
      const darkness = (0.6 * edge ** 2) / (1 + (i * 0.25) ** 2)
      return [smooth(0.88, 1, radius), i === 0 || i === 2 ? 1 : 0, 1 - Math.min(0.42, darkness), 1]
    })
    compare(
      'shadow',
      actual,
      expected.map((v) => Math.round(v * 255)),
    )
  })
  test(api + ' Modern low and HDR surfaces, motion and depth casters match the reference', async ({ page }) => {
    // Hardware WebGL2 compiles each distinct material on its first draw.
    test.setTimeout(240_000)
    const errors = await openRenderPage(page, fixture)
    const { results, shadows } = await run<typeof Checks, 'forward'>(page, 'forward', api)
    await test.step('DEPTH_ONLY splats keep sun and local shadows with perspective near = 2', async () => {
      expect(shadows).toEqual({ vintageSun: true, modernSun: true, localInside: true, localOutside: false })
    })
    expect(errors).toEqual([])
    for (const [name, expected] of Object.entries(forwardReference(api))) compare(name, results[name]!, expected)
  })
  test(api + ' Modern horizons and water match reconstructed world points', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const results = await run<typeof Checks, 'surfaces'>(page, 'surfaces', api)
    expect(errors).toEqual([])
    for (const [name, expected] of Object.entries(surfaceReference()))
      compare(name, results[name as keyof typeof results], expected)
  })
  test(api + ' Modern screen passes match independent pixel filters', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const { results, gpu } = await run<typeof Checks, 'screens'>(page, 'screens', api)
    test.info().annotations.push({ type: 'GPU', description: gpu })
    expect(errors).toEqual([])
    for (const [name, expected] of Object.entries(screenReference()))
      compare(name, results[name as keyof typeof results], expected)
  })
}

const squared = (d: number) => Math.max(0, Math.abs(d) - 1) ** 2
function gridReference(limit: number) {
  const stride = Math.ceil(limit / 32)
  const words = new Uint32Array(4096 * stride)
  for (let cell = 0; cell < 4096; cell++) {
    const x = (cell % 16) * 2 - 15 + 0.25,
      y = (Math.floor(cell / 16) % 16) * 2 - 15 - 0.5,
      z = Math.floor(cell / 256) * 2 - 15 + 0.75
    for (let i = 0; i < Math.min(limit - 1, 240); i++) {
      const distance = squared((i % 17) - 8 - x) + squared((i % 13) - 6 - y) + squared((i % 11) - 5 - z)
      if (distance < (1.1 + (i % 4)) ** 2) words[cell * stride + (i >> 5)]! |= 1 << (i % 32)
    }
  }
  return words
}
test('webgpu Modern cluster masks and histogram match the full reference buffers', async ({ page }) => {
  const errors = await openRenderPage(page, fixture)
  const { grids, bins, exposure, gpu } = await run<typeof Checks, 'compute'>(page, 'compute', 'webgpu')
  test.info().annotations.push({ type: 'GPU', description: gpu })
  expect(errors).toEqual([])
  expect(grids.map(({ limit }) => limit)).toEqual([16, 64, 256])
  for (const { limit, words } of grids) {
    const expected = gridReference(limit)
    expect(words).toHaveLength(expected.length)
    const index = words.findIndex((word, i) => word !== expected[i])
    expect(index, 'limit ' + limit + ' word ' + index + ' expected ' + expected[index] + ' got ' + words[index]).toBe(
      -1,
    )
  }
  const histogram = Array<number>(64).fill(0)
  for (const y of [0.5, 2.5])
    for (const x of [0.5, 2.5]) {
      const log = Math.log2(down(x, y) / 255)
      histogram[Math.floor(clamp((log + 12) * 4, 0, 63))]!++
    }
  expect(bins).toEqual(histogram)
  const mean = histogram.reduce((sum, n, i) => sum + n * ((i + 0.5) / 4 - 12), 0) / 4
  expect(exposure).toBeCloseTo(clamp(0.18 / 2 ** mean, 0.25, 4), 5)
})
