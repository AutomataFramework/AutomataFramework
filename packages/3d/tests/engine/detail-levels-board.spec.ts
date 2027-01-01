import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './detail-levels-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./detail-levels-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' tiles both mesh levels on every step of a slow approach', async ({ page }, info) => {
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
    for (const { lighting, off, near, coverage, differences } of board.readings) {
      expect(off, lighting).toBeGreaterThan(30)
      expect(near, lighting).toBeGreaterThan(30)
      expect(Math.max(...differences), lighting).toBeLessThan(0.14)
      expect(Math.min(...differences), lighting).toBeGreaterThan(0.11)
      for (let frame = 0; frame < 16; frame++) {
        const incoming = (frame < 8 ? frame + 1 : 15 - frame) * 800
        expect(coverage.slice(frame * 2, frame * 2 + 2), lighting).toEqual([6400 - incoming, incoming])
      }
    }
  })
