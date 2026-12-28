import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from '../../../../../tests/looks/radial.ts'

test.use({
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  for (const name of ['vintage', 'modern'] as const)
    test('RL-5 a pillar and overlapping ground shadows under ' + name + ' on ' + api, async ({ page }) => {
      test.setTimeout(180000)
      const errors = await openRenderPage(page, new URL('../../../../../tests/looks/radial.ts', import.meta.url))
      const result = await run<typeof Fixture, typeof name>(page, name, api)
      expect(errors.slice(0, 4)).toEqual([])
      expect(result.api).toBe(api)
      expect(result.before).toEqual([])
      expect(result.after).toContain(name + ' sprite')
      const [base, sky, shade, lit, beam] = result.centre
      expect(Math.abs(sky! - base!)).toBeLessThanOrEqual(2)
      expect(Math.abs(shade! - base!)).toBeLessThanOrEqual(2)
      expect(lit!).toBeGreaterThan(shade! + 2)
      // Red at (56, 48) with intensity 2, at 1 Vintage unit or 400π lumens per unit of intensity.
      const calibrated = name === 'vintage' ? 130 : 117
      expect(Math.abs(lit! - calibrated)).toBeLessThanOrEqual(2)
      expect(result.reference).toBeGreaterThan(24)
      expect(Math.abs(result.edge - result.reference)).toBeLessThanOrEqual(1)
      expect(Math.max(...result.outside) - Math.min(...result.outside)).toBeLessThanOrEqual(2)
      expect(result.wall[1]!).toBeGreaterThan(result.wall[0]! + 2)
      expect(result.actor[0]!).toBeGreaterThan(2)
      expect(Math.max(...result.actor) - Math.min(...result.actor)).toBeLessThanOrEqual(2)
      expect(result.contact[1]!).toBeLessThan(result.contact[0]!)
      expect(Math.abs(result.contact[1]! - result.contact[2]!)).toBeLessThanOrEqual(2)
      expect(Math.abs(result.behind[0]! - result.behind[1]!)).toBeLessThanOrEqual(2)
      if (name === 'modern') {
        expect(result.spot.lowered).toContainEqual({ setting: 'torch', reason: expect.stringContaining('spot') })
        expect(Math.abs(beam! - base!)).toBeLessThanOrEqual(2)
      } else expect(Math.abs(beam! - lit!)).toBeLessThanOrEqual(2)
      expect(result.report).toMatchObject({
        quality: 'low',
        lights: 3,
        shadowLights: 3,
        lowered: [3, 2, 1].map((id) => ({ setting: 'light-' + id, reason: 'passes.lights' })),
      })
    })
