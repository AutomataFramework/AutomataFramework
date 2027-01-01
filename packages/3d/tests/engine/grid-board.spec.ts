import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './grid-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./grid-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' aligns snapped motion, ordered coverage and palette output', async ({ page }, info) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'gridBoard'>(page, 'gridBoard', api)
    const directory = process.env.U2C_BOARD_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    const pictures = new Map(board.results.map((result) => [result.name, result]))
    for (const { name, png } of board.results)
      writeFileSync(join(directory, api + '-' + name + '.png'), Buffer.from(png, 'base64'))
    expect(errors).toEqual([])
    expect(board.api).toBe(api)
    for (const lighting of ['physical', 'retro', 'painted']) {
      const image = (suffix: string) => pictures.get(lighting + '-' + suffix)!.png
      expect(image('off') === image('reset'), lighting).toBe(true)
      expect(image('off') === image('snap'), lighting).toBe(false)
      expect(image('snap') === image('on'), lighting).toBe(false)
    }
    expect(board.coverage.samples).toBe(6400)
    expect(board.coverage.visible).toBe(3200)
    expect(board.coverage.errors).toBe(0)
    expect(board.coverage.blendedSamples).toBeGreaterThan(6000)
    expect(board.table).toBe(64)
    expect(pictures.get('grid-off')!.rows).toBe(240)
    expect(pictures.get('grid-off')!.png === pictures.get('grid-textures')!.png).toBe(false)
    expect(pictures.get('grid-off')!.colours).toBeGreaterThan(56)
    for (const name of ['grid-exact', 'grid-table']) {
      expect(pictures.get(name)!.colours).toBeGreaterThan(3)
      expect(pictures.get(name)!.colours).toBeLessThanOrEqual(56)
    }
    for (const [kind, check] of Object.entries(board.figuresFaded)) {
      expect.soft(check.samples, kind).toBeGreaterThan(1000)
      expect.soft(check.errors, kind).toBe(0)
    }
    for (const [look, motion] of Object.entries(board.jitter)) {
      expect.soft(motion.stationary, look).toBeLessThan(0.01)
      expect.soft(motion.pan, look).toBeLessThan(0.01)
    }
    expect(board.shift).toBeLessThan(0)
    expect(board.errors).toBe(0)
    expect(board.exposed).toBeGreaterThan(300)
    expect(board.trail).toBe(0)
  })
