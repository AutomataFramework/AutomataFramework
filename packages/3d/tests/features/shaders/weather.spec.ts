import { test, expect } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Checks from './weather-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
for (const api of ['webgpu', 'webgl2'] as const) {
  test('M4A.0g rain settles, freezes and overlaps drops on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./weather-page.ts', import.meta.url))
    const result = await run<typeof Checks, 'weatherSamples'>(page, 'weatherSamples', api)
    const { panes, settled, early, repeat, frozen, rings, drift } = result
    expect(errors).toEqual([])
    expect(panes[0]![0]).toBeCloseTo(0.08 / 1.04, 5)
    expect(panes[0]![2]).toBeCloseTo(0.4 + (0.6 * 0.08) / 1.04, 5)
    expect(panes[1]).toEqual(panes[0]!)
    expect(panes[2]![1]).toBeCloseTo(panes[0]![1]! * 0.8, 5)
    expect(panes[3]![2]).toBeCloseTo(1, 5)
    for (const [still, downwind] of drift) expect(downwind).toBeCloseTo(still!, 4)
    expect(drift.some(([still, , shifted]) => still !== shifted)).toBe(true)
    expect(settled).toEqual(repeat)
    expect(frozen).toEqual(settled)
    expect(settled.every((row) => row[3] === 0)).toBe(true)
    expect(settled.some((row, i) => row[2]! > early[i]![2]!)).toBe(true)
    expect(rings).toHaveLength(300)
    const peak = Math.max(...rings.slice(1).flatMap((row, i) => row.map((value, j) => Math.abs(value - rings[i]![j]!))))
    expect(peak).toBeGreaterThan(0.00001)
    expect(peak).toBeLessThan(0.0041)
  })
  test('M4A.0g a glass box shows its far face under both lights on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./weather-page.ts', import.meta.url))
    const results = await run<typeof Checks, 'glassBoxes'>(page, 'glassBoxes', api)
    expect(errors).toEqual([])
    for (const look of ['vintage', 'low', 'medium', 'high'] as const) {
      const [near, both] = results[look]
      expect(both, look).not.toEqual(near)
      expect(
        both!.some((value) => value > 0),
        look,
      ).toBe(true)
    }
  })
}
