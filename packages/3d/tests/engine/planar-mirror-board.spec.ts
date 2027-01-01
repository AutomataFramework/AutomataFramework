import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './planar-mirror-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./planar-mirror-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' reflects only the front of a flat mirror or still water', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const row of board.rows)
      writeFileSync(join(directory, [api, row.lighting, row.mode].join('-') + '.png'), Buffer.from(row.png, 'base64'))
    writeFileSync(
      join(directory, api + '-planar.json'),
      JSON.stringify(
        board.rows.map(({ png: _png, ...row }) => row),
        null,
        2,
      ),
    )
    expect(errors).toEqual([])
    expect(board.api).toBe(api)
    expect(board.bytes).toEqual({ buffers: 0, textures: 0 })
    for (const row of board.rows) {
      expect(row.baseline).toBe(true)
      expect(row.noMirror).toBe(true)
      expect(row.weaker).toBeGreaterThan(0)
      expect(row.blurred).toBeGreaterThan(0)
      expect(row.disabled).toEqual([])
      expect(row.high).toEqual(['mirror/large/forward'])
      expect(row.ultra).toEqual(['mirror/large/forward', 'mirror/small/forward'])
      expect(row.allocations).toEqual(['mirror/large/320x180', 'mirror/small/320x180'])
      for (const point of [row.direct, row.reflected]) {
        expect(point.count).toBeGreaterThan(20)
        expect(point.error).toBeLessThanOrEqual(1)
      }
      expect(row.changes).toBe(0)
    }
  })
