import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './foliage-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./foliage-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' keeps a windy meadow still with less motion', async ({ page }, info) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, fixture)
    const samples = await run<typeof Checks, 'sampleWind'>(page, 'sampleWind', api)
    const tips = []
    for (const { height, speed, seconds, x, y, z, prior } of samples) {
      if (!seconds || !height || !speed) expect(prior).toEqual([x, y, z])
      else if (height === 0.43 && seconds === 1) expect(prior[0]).not.toBeCloseTo(x, 5)
      if (!height || !speed) {
        expect([x, y, z].map((value) => value + 0)).toEqual([0, Math.fround(height), 0])
        continue
      }
      const bend = x * Math.cos(2) + z * Math.sin(2)
      expect(bend).toBeGreaterThan(0)
      expect(bend).toBeLessThanOrEqual(height * 0.5 + 1e-6)
      expect(x * Math.sin(2) - z * Math.cos(2)).toBeCloseTo(0, 5)
      expect(y).toBeLessThan(height)
      expect(Math.abs(Math.sqrt(x * x + y * y + z * z) - height)).toBeLessThan(height * 0.02)
      if (height === 0.43) tips.push(bend)
    }
    expect(Math.max(...tips)).toBeGreaterThan(0.15)
    expect(Math.max(...tips)).toBeLessThan(0.2)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const { name, png } of board.results)
      writeFileSync(join(directory, api + '-' + name + '.png'), Buffer.from(png, 'base64'))
    expect(board.api).toBe(api)
    expect(errors).toEqual([])
    expect(board.results).toHaveLength(12)
    expect(board.last).toEqual(board.first)
    for (const { lighting, empty, visible, green, moving, frozen } of board.readings) {
      expect(empty, lighting).toBe(0)
      expect(visible, lighting).toBeGreaterThan(5000)
      expect(green, lighting).toBeGreaterThan(1000)
      expect(moving, lighting).toBeGreaterThan(1000)
      expect(frozen, lighting).toBe(0)
    }
  })
