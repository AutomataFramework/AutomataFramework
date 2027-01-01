import { createHash } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './pixel-grid-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
for (const api of ['webgpu', 'webgl2'] as const) {
  test(
    api +
      ' Vintage fills the screen with nearest pixels and supports whole and sharp scaling without settled flicker or resource growth',
    async ({ page }, info) => {
      test.setTimeout(240000)
      const errors = await openRenderPage(page, new URL('./pixel-grid-page.ts', import.meta.url))
      const result = await run<typeof Checks, 'capture'>(page, 'capture', api)
      expect(errors).toEqual([])
      expect(result.api).toBe(api)
      for (const name of ['low', 'high'] as const) {
        const digest = createHash('sha256').update(Buffer.from(result[name], 'base64')).digest('hex')
        info.annotations.push({ type: api + '/vintage-' + name + '-pixel/850x510', description: digest })
      }
      expect(result.defaultLines).toBe(360)
      expect(result.lowSize).toEqual([400, 240, 850 * 510 * 4])
      expect(result.highSize).toEqual([800, 480, 850 * 510 * 4])
      expect(result.lowNearest).toBe(0)
      expect(result.highNearest).toBe(0)
      expect(result.whole).toBe(0)
      expect(result.sharp).toBe(0)
      expect(result.snap).toBeGreaterThan(0)
      expect(result.warp).toBeGreaterThan(0)
      expect(result.moved).toBeGreaterThan(0)
      expect(result.flicker).toBe(0)
      expect(result.motion).toBe(0)
      expect(new Set(result.unchanged)).toEqual(new Set([0]))
      expect(result.samples).toHaveLength(12)
      for (const { width, height, lines, requested, before, after } of result.samples) {
        expect(lines).toBe(Math.min(height, requested))
        expect(before.textures).toBeGreaterThan(0)
        expect(before.listeners).toBeGreaterThan(0)
        expect(after, width + 'x' + height + ' at ' + lines).toEqual(before)
      }
      await test.step('100 look switches keep GPU bytes and listener counts flat', async () => {
        const switching = await run<typeof Checks, 'switches'>(page, 'switches', api)
        expect(errors).toEqual([])
        expect(switching.api).toBe(api)
        expect(switching.samples).toHaveLength(100)
        expect(switching.baseline).toHaveLength(3)
        expect(switching.readback).toBeGreaterThan(0)
        for (const sample of switching.baseline) {
          expect(sample.textures).toBeGreaterThan(0)
          expect(sample.listeners).toBeGreaterThan(0)
        }
        for (const [index, sample] of switching.samples.entries())
          expect(sample, String(index)).toEqual(switching.baseline[index % 3])
      })
    },
  )
}
