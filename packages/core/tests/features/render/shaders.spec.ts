import { expect, test, type Page } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../lib/render-page.ts'
import { films, picture, sharpenReference, toneCases, toneReference } from './shader-reference.ts'
import type * as Checks from './shaders-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
type ShaderChecks = typeof Checks
const open = (page: Page) => openRenderPage(page, new URL('./shaders-page.ts', import.meta.url))
const { width, height } = picture
const pixels = Array.from({ length: width * height }, (_, index) => [index % width, Math.floor(index / width)] as const)
/** The greatest distance between two lists of colours, in levels of 255. */
const apart = (found: readonly number[], wanted: readonly number[]) => {
  expect(found).toHaveLength(wanted.length)
  return Math.max(...found.map((value, index) => Math.abs(value - wanted[index]!)))
}

for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ': the tone curve is within one level of its reference', async ({ page }) => {
    const errors = await open(page)
    const found = await run<ShaderChecks, 'tones'>(page, 'tones', api)
    const wanted = toneCases.flatMap((given) =>
      toneReference(given.slice(0, 20), given.slice(20, 23), given[24]!, given[25]!),
    )
    expect(new Set(wanted.map((value) => Math.round(value * 255))).size).toBeGreaterThan(200)
    expect(apart(found.flat(), wanted) * 255).toBeLessThan(1)
    expect(errors).toEqual([])
  })

  test(api + ': sharpening is within one level of its reference', async ({ page }) => {
    const errors = await open(page)
    const found = await run<ShaderChecks, 'sharpened'>(page, 'sharpened', api)
    for (const [index, strength] of [0, 0.24, 1].entries()) {
      const wanted = pixels.flatMap(([x, y]) =>
        sharpenReference(picture, strength, x, y)
          .map((value) => Math.min(255, value * 255))
          .concat(255),
      )
      expect(apart(found[index]!, wanted), 'strength ' + strength).toBeLessThanOrEqual(1)
    }
    expect(errors).toEqual([])
  })

  test(api + ': the grade of a whole picture is within one level, and grain stays in its bounds', async ({ page }) => {
    const errors = await open(page)
    const { plain, sharp, grain } = await run<ShaderChecks, 'graded'>(page, 'graded', api)
    const film = films.at(-2)!
    const wanted = (strength: number) =>
      pixels.flatMap(([x, y]) => {
        const light = sharpenReference(picture, strength, x, y)
        const colour = toneReference(film, light, (x + 0.5) / width, (y + 0.5) / height)
        return colour.map((value) => value * 255).concat(255)
      })
    expect(apart(plain, wanted(0))).toBeLessThanOrEqual(1)
    expect(apart(sharp, wanted(0.24))).toBeLessThanOrEqual(1)
    // The noise comes from the sine of a large number, which each driver rounds in its own way.
    expect(apart(grain, plain)).toBeLessThanOrEqual(0.06 * 255 + 1)
    expect(apart(grain, plain)).toBeGreaterThan(4)
    expect(errors).toEqual([])
  })

  test(api + ': pictures of a colour, a depth and an owner fill the targets of a pass', async ({ page }) => {
    const errors = await open(page)
    const { depth, ...result } = await run<ShaderChecks, 'written'>(page, 'written', api)
    expect(result).toEqual({ colour: true, owner: true })
    expect(depth).toBeLessThanOrEqual(1)
    expect(errors).toEqual([])
  })
}
