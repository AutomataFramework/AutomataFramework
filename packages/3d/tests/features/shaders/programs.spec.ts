import { expect, test, type Page } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Checks from './programs-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
type ProgramChecks = typeof Checks
const open = (page: Page) => openRenderPage(page, new URL('./programs-page.ts', import.meta.url))
const [width, height] = [32, 16]
const pixel = (bytes: readonly number[], x: number, y: number) =>
  bytes.slice((y * width + x) * 4, (y * width + x) * 4 + 4)
/** The columns that hold a drawn pixel. */
const columns = (bytes: readonly number[]) =>
  Array.from({ length: width }, (_, x) => x).filter((x) =>
    Array.from({ length: height }, (_, y) => y).some((y) => pixel(bytes, x, y).some((value) => value > 0)),
  )
const drawn = (bytes: readonly number[]) => bytes.filter((value, index) => index % 4 === 3 && value).length
const span = (bytes: readonly number[]) => [columns(bytes)[0], columns(bytes).at(-1)]

for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ': the plain mesh is lit, skinned and hidden behind the scene', async ({ page }) => {
    const errors = await open(page)
    const { plain, still, moved, faded } = await run<ProgramChecks, 'meshes'>(page, 'meshes', api)
    // The light is .25 + .75 × .8, and half of the green is the tint.
    expect(pixel(plain, 4, 8)).toEqual([255, 128, 128, 217])
    expect(span(plain)).toEqual([0, 15])
    expect(still).toEqual(plain)
    expect(span(moved)).toEqual([16, 31])
    expect(pixel(moved, 20, 8)).toEqual(pixel(plain, 4, 8))
    expect(span(faded)).toEqual([16, 31])
    expect(errors).toEqual([])
  })

  test(api + ': the plain splat is an ellipse, skinned and hidden behind the scene', async ({ page }) => {
    const errors = await open(page)
    const { plain, still, moved, faded } = await run<ProgramChecks, 'splats'>(page, 'splats', api)
    expect(pixel(plain, 8, 8)).toEqual([255, 128, 128, pixel(plain, 8, 8)[3]!])
    // The middle is at pixel 8, and half strength is 1.177 × .2 × 16 = 3.8 pixels away.
    expect(span(plain)).toEqual([4, 11])
    expect(pixel(plain, 4, 5)).toEqual([0, 0, 0, 0])
    expect(still).toEqual(plain)
    expect(span(moved)).toEqual([20, 27])
    expect(span(faded)).toEqual([16, 19])
    expect(errors).toEqual([])
  })

  test(api + ': a card is cut out, and a built scene fades by its pixels and opens to the eye', async ({ page }) => {
    const errors = await open(page)
    const { solid, clear, whole, sparse, facing, away } = await run<ProgramChecks, 'built'>(page, 'built', api)
    expect(pixel(solid, 4, 8)).toEqual([10, 20, 30, 255])
    expect(columns(clear)).toEqual([])
    // .5 × (.45 + .14 + .41 × .8 / 1.118)
    expect(pixel(whole, 4, 8)).toEqual([113, 113, 113, 255])
    expect(span(whole)).toEqual([0, 15])
    expect(drawn(whole)).toBe(256)
    expect(drawn(sparse)).toBe(64)
    expect(pixel(sparse, 0, 0)).toEqual(pixel(whole, 0, 0))
    expect(facing).toEqual(whole)
    expect(columns(away)).toEqual([])
    expect(errors).toEqual([])
  })
}
