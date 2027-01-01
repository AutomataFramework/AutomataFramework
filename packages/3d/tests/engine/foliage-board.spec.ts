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
