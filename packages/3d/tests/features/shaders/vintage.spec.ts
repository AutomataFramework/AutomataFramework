import { finishReference, modes, screenReference } from './vintage-screen.ts'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import { materialCases, materialReference } from './vintage-material.ts'
import {
  lightCases,
  lightReference,
  figureCases,
  figureReference,
  environmentCases,
  environmentReference,
} from './vintage-reference.ts'
import type * as Checks from './vintage-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
const grids = [
  ['materials', materialCases, materialReference],
  ['lights', lightCases, lightReference],
  ['figures', figureCases, figureReference],
  ['obstacles', environmentCases, environmentReference],
] as const
for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ' Vintage native and scaled screens reconstruct colour, depth and owner edges', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./vintage-page.ts', import.meta.url))
    const {
      results: actual,
      sharpened,
      samples,
      scene,
      decal,
      edge,
    } = await run<typeof Checks, 'screens'>(page, 'screens', api)
    expect(errors).toEqual([])
    expect(sharpened, 'sharpening the flat 2 by 2 grid ignores white padding').toEqual(
      Array.from({ length: 16 }, () => [96, 96, 96, 255]).flat(),
    )
    expect(edge).toHaveLength(6)
    for (const [index, value] of [0, 40, 128, 215, 255, 255].entries())
      expect(Math.abs(edge[index]! - value)).toBeLessThanOrEqual(1)
    const light = [0.27 + 0.77 * 0.66, 0.23 + 0.715 * 0.66, 0.21 + 0.72 * 0.66]
    const surface = (r: number, g: number, b: number, a: number) =>
      [r * light[0]!, g * light[1]!, b * light[2]!, a * 0.8].map(Math.round)
    for (const [actualPixel, wanted] of [
      [scene, surface(160, 100, 80, 255)],
      [decal, surface(40, 80, 120, 128)],
    ] as const) {
      expect(actualPixel).toHaveLength(4)
      for (const [channel, value] of wanted.entries())
        expect(
          Math.abs(actualPixel[channel]! - value),
          'pixel ' + actualPixel + ' expected ' + wanted,
        ).toBeLessThanOrEqual(1)
    }
    const expectedFinish = finishReference()
    expect(samples).toHaveLength(expectedFinish.length)
    for (const [index, value] of expectedFinish.entries())
      expect(Math.abs(samples[index]! - value), 'finish ' + index + ' in ' + samples).toBeLessThanOrEqual(1)
    for (const [i, mode] of modes.entries()) {
      const expected = screenReference(mode),
        picture = actual[i]!
      expect(picture).toHaveLength(expected.length)
      const differences = expected.map((value, channel) => Math.abs(value - picture[channel]!))
      const worst = Math.max(...differences),
        at = differences.indexOf(worst)
      expect(
        worst,
        'scale ' + mode.scale + ' byte ' + at + ' expected ' + expected[at] + ' got ' + picture[at],
      ).toBeLessThanOrEqual(1)
    }
  })
  for (const [name, cases, reference] of grids) {
    test(api + ' Vintage ' + name + ' match the reference grid', async ({ page }) => {
      const errors = await openRenderPage(page, new URL('./vintage-page.ts', import.meta.url))
      const actual = await run<typeof Checks, typeof name>(page, name, api)
      expect(errors).toEqual([])
      expect(actual).toHaveLength(cases.length)
      for (const [i, values] of cases.entries()) {
        const expected = reference(values.map(Math.fround))
        expect(actual[i]).toHaveLength(expected.length)
        for (const [channel, value] of expected.entries()) {
          const got = actual[i]![channel]!
          expect(
            Math.abs(value - got),
            name + ' case ' + i + ' channel ' + channel + ' expected ' + value + ' got ' + got,
          ).toBeLessThanOrEqual(1 / 255)
        }
      }
    })
  }
}
