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
  test(api + ' froxel fog preserves LDR surface brightness and motion with extra targets', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const { hdr, ldr } = await run<typeof Checks, 'movingFog'>(page, 'movingFog', api)
    expect(errors).toEqual([])
    const ratios = ldr.still.map((value, index) => (value / hdr.still[index]!) ** 2.2)
    expect(Math.abs(ratios[0]! - 1)).toBeLessThan(0.1)
    expect(Math.abs(ratios[1]! / ratios[0]! - 1)).toBeLessThan(0.1)
    expect(Math.abs(ldr.turned[1]! - ldr.still[1]!)).toBeGreaterThan(20)
    expect(Math.abs(ldr.turned[1]! - hdr.turned[1]!)).toBeLessThan(5)
  })
  test(api + ' froxel fog uses parallel sky rays and preserves bloom across silhouettes', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const pixels = await run<typeof Checks, 'parallelSky'>(page, 'parallelSky', api)
    expect(errors).toEqual([])
    for (let row = 0; row < 4; row++) {
      const height = 0.75 - row * 0.5
      const blue = 255 * (1 - Math.exp(-Math.exp(-2 * height)))
      for (let column = 0; column < 4; column++) {
        const offset = 4 * (4 * row + column)
        expect(pixels[offset]).toBe(51)
        expect(Math.abs(pixels[offset + 2]! - (column ? blue : 0))).toBeLessThan(1)
      }
    }
  })
  test(api + ' froxel fog covers LDR scattering sky before FXAA and with extra targets', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const pixels = await run<typeof Checks, 'skyFog'>(page, 'skyFog', api)
    expect(errors).toEqual([])
    for (const index of [0, 2]) {
      expect(pixels[index]![2]!).toBeGreaterThan(20)
      expect(pixels[index + 1]).toEqual([153, 0, 0])
    }
  })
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
      expect(row.passes).toBe(api === 'webgpu' ? 2 : 0)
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

test('webgpu froxel fog on static surfaces follows ambient strength and resets on cuts and mood changes', async ({
  page,
}) => {
  const errors = await openRenderPage(page, fixture)
  const { day, night, unlit } = await run<typeof Checks, 'staticFog'>(page, 'staticFog', 'webgpu')
  expect(errors).toEqual([])
  expect(day).toBeGreaterThan(160)
  expect(night / day).toBeCloseTo(0.26, 2)
  expect(unlit).toBe(153)
})

test('webgpu froxel fog samples local probe colours across an orthographic sky', async ({ page }) => {
  const errors = await openRenderPage(page, fixture)
  const pixels = await run<typeof Checks, 'fieldFog'>(page, 'fieldFog', 'webgpu')
  expect(errors).toEqual([])
  expect(pixels[0]![0]!).toBeGreaterThan(pixels[0]![2]! + 100)
  expect(pixels[1]![2]!).toBeGreaterThan(pixels[1]![0]! + 100)
})
