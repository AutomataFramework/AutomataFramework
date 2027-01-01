import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './specular-aa-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./specular-aa-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  for (const preset of ['modern', 'vintage'] as const)
    test(
      api + ' ' + preset + ' stabilizes moving highlights and occludes corridor reflections',
      async ({ page }, info) => {
        test.setTimeout(180000)
        const errors = await openRenderPage(page, fixture)
        const result = await page.evaluate(
          ({ api: backend, preset: look }) =>
            (globalThis as unknown as { checks: typeof Checks }).checks.board(backend, look),
          { api, preset },
        )
        const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
        mkdirSync(directory, { recursive: true })
        for (const mode of ['off', 'on', 'occluded'] as const) {
          const { mean, variance, frames } = result[mode]
          const prefix = api + '-' + preset + '-' + mode
          const records = frames.map(({ png, ...record }, index) => {
            writeFileSync(join(directory, prefix + '-' + index + '.png'), Buffer.from(png, 'base64'))
            return record
          })
          writeFileSync(join(directory, prefix + '.json'), JSON.stringify({ mean, variance, frames: records }))
          expect(frames).toHaveLength(8)
        }
        expect(errors).toEqual([])
        expect(result.api).toBe(api)
        for (const [roughness, sky, crevice] of result.samples) {
          expect(roughness).toBeGreaterThanOrEqual(0.03999)
          expect(roughness).toBeLessThanOrEqual(1)
          expect(sky).toBe(1)
          expect(crevice).toBeGreaterThanOrEqual(0)
          expect(crevice).toBeLessThan(1)
        }
        expect(result.samples[0]![0]).toBeCloseTo(Math.sqrt(0.2 ** 2 + 0.18), 5)
        expect(result.samples[2]![0]).toBeCloseTo(0.04, 5)
        expect(result.samples[0]![2]).toBeGreaterThan(result.samples[1]![2]!)
        expect(result.on.variance).toBeLessThan(result.off.variance)
        expect(result.occluded.mean).toBeGreaterThan(0)
        expect(result.occluded.mean).toBeLessThan(result.on.mean)
      },
    )
