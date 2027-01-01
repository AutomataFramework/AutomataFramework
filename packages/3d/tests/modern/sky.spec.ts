import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { openRenderPage, run, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './sky.ts'

test.use({ launchOptions: renderLaunchOptions() })
const fixture = new URL('./sky.ts', import.meta.url)
const shaders: string[] = (
  JSON.parse(readFileSync('tests/characterization/shaders-m4b-1.snap', 'utf8')) as string[]
).filter(
  (line) =>
    !line.includes(' | CLOUD_SHADOW | ') &&
    !line.includes(' | clouds ') &&
    !line.includes(' | fog ') &&
    !line.includes(' | volumes '),
)

for (const api of ['webgl2', 'webgpu'] as const) {
  test(api + ' keeps all eleven gradient presets pixel identical', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const result = await run<typeof Checks, 'presets'>(page, 'presets', api)
    expect(errors).toEqual([])
    expect(result).toHaveLength(11)
    for (const { id, original, gradient } of result) expect(gradient, id).toBe(original)
  })

  test(
    api + ' renders a non-HDR scattering sky with temporal AA, AO and contact shadows across resize',
    async ({ page }) => {
      const errors = await openRenderPage(page, fixture)
      const { results, lines } = await run<typeof Checks, 'extraTargets'>(page, 'extraTargets', api)
      expect(errors).toEqual([])
      const first = results[0]!
      const resized = results[1]!
      expect(first).toMatchObject({ api, sky: 'scattering', hdr: false })
      expect(results.map((row) => row.builds)).toEqual([1, 1])
      expect(first.halo[0]!).toBeGreaterThan(first.side[0]! + 10)
      expect(resized.halo[0]!).toBeLessThan(first.halo[0]! - 10)
      expect(resized.zenith[2]!).toBeGreaterThan(resized.zenith[0]! + 10)
      expect(lines).toEqual(shaders.filter((line) => line.startsWith(api + ' | ') && !line.includes('sky-backdrop |')))
    },
  )

  test(api + ' rebuilds the scattering sky only when the sun or air changes', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const { results, lines } = await run<typeof Checks, 'scatter'>(page, 'scatter', api)
    expect(errors).toEqual([])
    expect(lines).toEqual(shaders.filter((line) => line.startsWith(api + ' | ') && !line.includes('EXTRA')))
    const first = results[0]!
    expect(first).toMatchObject({ api, sky: 'scattering', size: api === 'webgpu' ? 128 : 64 })
    expect(first.halo[0]!).toBeGreaterThan(first.side[0]! + 10)
    expect(first.zenith[2]!).toBeGreaterThan(first.zenith[0]! + 10)
    expect(first.horizon[0]!).toBeGreaterThan(first.zenith[0]! + 20)
    expect(results.map((row) => row.builds)).toEqual([1, 0, 1, 0, 1, 0])
    expect(first.memory.listeners).toBeGreaterThan(0)
    for (const [index, row] of results.entries()) {
      expect(row.memory).toEqual(first.memory)
      expect(row.passes).toBe(index % 2 ? 0 : api === 'webgpu' ? 3 : 2)
      if (index % 2) expect(row.hash).toBe(results[index - 1]!.hash)
    }
    expect(results[2]!.halo[0]!).toBeLessThan(first.halo[0]! - 10)
    expect(results[4]!.zenith[0]!).toBeGreaterThan(results[4]!.zenith[2]!)
    expect(results[4]!.floor).not.toEqual(results[2]!.floor)
  })
}

test('WebGL2 without float targets draws a gradient without a table pass', async ({ page }) => {
  const errors = await openRenderPage(page, fixture, ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'])
  const { sky, names } = await run<typeof Checks, 'fallback'>(page, 'fallback', 'webgl2')
  expect(errors).toEqual([])
  expect(sky).toBe('gradient')
  expect(names).not.toContain('atmosphere')
})
