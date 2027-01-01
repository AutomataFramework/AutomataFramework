import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './painted-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./painted-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ' painted light calibrates base, shadows, falloff and lamp stages', async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const samples = await run<typeof Checks, 'calibration'>(page, 'calibration', api)
    expect(errors).toEqual([])
    const close = (pixel: number, expected: number[]) =>
      expected.forEach((value, channel) =>
        expect(Math.abs(samples[pixel]![channel]! - 255 * value)).toBeLessThanOrEqual(1),
      )
    close(0, [0.16, 0.16, 0.17])
    close(1, [0.46, 0.54, 0.68])
    close(6, [0.08, 0.16, 0.67])
    for (let channel = 0; channel < 3; channel++) {
      const base = samples[0]![channel]!
      const peak = samples[2]![channel]! - base
      expect(peak).toBeGreaterThan(100)
      expect(samples[3]![channel]! - base).toBeLessThan(peak / 2)
      expect(samples[4]![channel]!).toBeGreaterThan(base)
      expect(Math.abs(samples[4]![channel]! - samples[5]![channel]!)).toBeLessThanOrEqual(1)
    }
  })
  test(api + ' keeps GPU bytes and listeners flat through 100 shading switches', async ({ page }) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, fixture)
    const result = await run<typeof Checks, 'switches'>(page, 'switches', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.baseline).toHaveLength(3)
    expect(result.samples).toHaveLength(100)
    result.samples.forEach((memory, index) => expect(memory, String(index)).toEqual(result.baseline[index % 3]))
    expect(result.readback).toBeGreaterThan(0)
  })
  test(api + ' renders the four painted board scenes', async ({ page }, info) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, fixture)
    const directory = process.env.U2A_BOARD_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const scene of ['stone-interior', 'dusk-exterior', 'figure-lamp', 'calibration'] as const) {
      // oxlint-disable-next-line no-await-in-loop -- release each renderer before opening the next scene.
      const result = await page.evaluate(
        ({ backend, name }) => (globalThis as unknown as { checks: typeof Checks }).checks.board(backend, name),
        { backend: api, name: scene },
      )
      if (scene === 'calibration') {
        // oxlint-disable-next-line no-await-in-loop -- compare the same room with neutral streams on every bare mesh.
        const neutral = await page.evaluate(
          (backend) => (globalThis as unknown as { checks: typeof Checks }).checks.board(backend, 'calibration', true),
          api,
        )
        expect(neutral.png === result.png, 'absent paint must give the same bytes as neutral paint').toBe(true)
      }
      expect(errors).toEqual([])
      expect(result.levels, scene).toBeGreaterThan(32)
      writeFileSync(join(directory, api + '-' + scene + '.png'), Buffer.from(result.png, 'base64'))
    }
  })
}
