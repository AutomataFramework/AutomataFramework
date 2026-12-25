import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Seams from './seams.ts'
test.use({ launchOptions: renderLaunchOptions() })
test('A-24c masks the same square on WebGPU and WebGL2', async ({ page }) => {
  const errors = await openRenderPage(page, new URL('./seams.ts', import.meta.url))
  const results = await Promise.all(
    (['webgpu', 'webgl2'] as const).map((api) => run<typeof Seams, 'mask'>(page, 'mask', api)),
  )
  expect(results.map((item) => item.api)).toEqual(['webgpu', 'webgl2'])
  for (const result of results) {
    expect(errors).toEqual([])
    expect(result.names).toEqual(['base', 'mask', 'fill'])
    expect(result.format).toBe('depth24plus-stencil8')
    expect(result.pixels).toEqual(
      Array.from({ length: 256 }, (_, index) => [
        0,
        index % 16 >= 4 && index % 16 < 12 && index >= 64 && index < 192 ? 255 : 0,
        0,
        255,
      ]).flat(),
    )
  }
})
for (const api of ['webgpu', 'webgl2'] as const)
  test('A-24c batches 100 tints, shares light and repeats debanding on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./seams.ts', import.meta.url))
    const result = await run<typeof Seams, 'boxes'>(page, 'boxes', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.draws).toBe(1)
    expect(result.triangles).toBe(1200)
    expect(result.fields).toEqual(['tint'])
    expect(result.names).toEqual(['sun', 'wind'])
    expect(result.centres[0]).toEqual([1, 128, 0, 0])
    for (const [index, values] of result.centres.entries()) {
      if (!index) continue
      expect(values[0]).toBe(index + 1)
      expect(values[2]).toBe(index)
      expect(values[3]).toBe(128)
    }
    expect(result.green).toBe(128)
    expect(result.masked).toBe('depth24plus-stencil8')
    expect(result.window).toEqual([1, 0])
    expect(result.depth).toBe('depth24plus')
    const targets = 100 * 100 * 4 * 4
    const whitePixel = 4
    expect(result.bytes).toEqual({ textures: targets + whitePixel, buffers: 0 })
    expect(result.released).toBe(0)
    expect(result.same).toBe(true)
    expect(result.programs).toBeGreaterThan(0)
    expect(result.noise).toEqual({ repeat: true, levels: [128, 129] })
  })
