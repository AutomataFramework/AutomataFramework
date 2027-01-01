import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './gpu-culling-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./gpu-culling-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' preserves every visible pixel while walking around an occluder', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const { name, png } of board.results)
      writeFileSync(join(directory, api + '-' + name + '.png'), Buffer.from(png, 'base64'))
    expect(board.api).toBe(api)
    expect(errors).toEqual([])
    expect(board.secondary).toHaveLength(9)
    for (const row of board.secondary) {
      expect(row.commands).toEqual([])
      expect(row.visibility).toBe(0)
      expect(row.differences).toBe(0)
      expect(row.lost).toBe(0)
      expect(row.visible.includes(2)).toBe(row.step === 'reveal')
    }
    expect(board.readings).toHaveLength(21)
    if (api === 'webgpu') expect(board.indexed).toEqual([0, 0, 1, 1, 1, 0, 1].flatMap((count) => [6, count, 0, 0, 3]))
    for (const row of board.readings) {
      const label = row.lighting + ' ' + row.step
      expect(row.lost, label).toBe(0)
      expect(row.differences, label).toBe(0)
      expect(row.direct, label).toEqual([])
      expect(row.visibility, label).toBe(api === 'webgpu' && row.step !== 'parallel' ? 4 : 0)
      expect(row.visible.includes(2), label).toBe(['reveal', 'around', 'moved'].includes(row.step))
      if (row.step === 'wall') expect(row.visible, label).toContain(3)
      if (api === 'webgl2' || row.step === 'parallel') expect(row.commands, label).toEqual([])
      else {
        const counts = row.commands.filter((_, i) => i % 5 === 1)
        expect(counts, label).toEqual([
          1,
          Number(row.step !== 'wall'),
          1,
          Number(!['wall', 'around', 'moved'].includes(row.step)),
        ])
        expect(
          row.commands.filter((_, i) => i % 5 === 3),
          label,
        ).toEqual([0, 0, 1, 2])
      }
    }
  })
