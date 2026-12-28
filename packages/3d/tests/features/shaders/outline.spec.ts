import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Checks from './outline-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
for (const api of ['webgpu', 'webgl2'] as const) {
  test(
    api + ' draws one line on the sphere, three cube creases and a flat region seam under every look',
    async ({ page }) => {
      const errors = await openRenderPage(page, new URL('./outline-page.ts', import.meta.url))
      const results = await run<typeof Checks, 'outlines'>(page, 'outlines', api)
      expect(errors).toEqual([])
      for (const result of results) {
        const detail = JSON.stringify(result)
        expect(result.boundary, detail).toBeGreaterThan(150)
        expect(result.wrong, detail).toBe(0)
        expect(result.border, detail).toBe(0)
        expect(result.widths, detail).toEqual(Array(16).fill(1))
        expect(result.cloud, detail).toBe(true)
        expect(result.identical, detail).toBe(true)
        expect(result.changes[0], detail).toBe(0)
        expect(Math.min(...result.rays), detail).toBeGreaterThan(15)
        expect(result.regions, detail).toEqual([0, 7, 203])
        expect(result.changes[2], detail).toBeGreaterThan(25)
      }
    },
  )
  test(api + ' bloom separates a white wall and a warm lantern, including hard thresholds', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./outline-page.ts', import.meta.url))
    const result = await run<typeof Checks, 'bloom'>(page, 'bloom', api)
    expect(errors).toEqual([])
    for (const pair of [result.retro, result.step]) {
      expect(pair[0]).toBe(0)
      expect(pair[1]).toBeGreaterThan(0)
    }
    for (const pair of [result.all, result.physical]) expect(pair.every((value) => value! > 0)).toBe(true)
  })
}

test('Modern High keeps one pixel of dark ink after temporal resolve and bloom', async ({ page }) => {
  const errors = await openRenderPage(page, new URL('./outline-page.ts', import.meta.url))
  const result = await run<typeof Checks, 'modernHigh'>(page, 'modernHigh', 'webgpu')
  expect(errors).toEqual([])
  expect(result).toHaveLength(4)
  for (const frame of result) {
    expect(frame.boundary).toBeGreaterThan(150)
    expect(frame.wrong, JSON.stringify(result)).toBe(0)
  }
})
