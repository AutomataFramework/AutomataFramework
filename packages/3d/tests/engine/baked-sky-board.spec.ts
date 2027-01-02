import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './baked-sky-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' blends sky light on a baked wall in physical, retro and painted lighting', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, new URL('./baked-sky-board.ts', import.meta.url))
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, api + '.json'), JSON.stringify(board.frames.map(({ png: _png, ...row }) => row)))
    for (const { lighting, share, png } of board.frames)
      writeFileSync(join(directory, [api, lighting, share].join('-') + '.png'), Buffer.from(png, 'base64'))
    expect(errors).toEqual([])
    expect(board.problems).toEqual([])
    expect(board.api).toBe(api)
    expect(board.released).toEqual({ buffers: 0, textures: 0 })
    for (const lighting of ['physical', 'retro', 'painted']) {
      const [warm, middle, cool] = board.frames.filter((row) => row.lighting === lighting).map((row) => row.samples)
      const shift = (panel: number) => warm![panel]![0]! - cool![panel]![0]!
      expect(shift(0), lighting).toBeGreaterThan(shift(1))
      expect(shift(1), lighting).toBeGreaterThan(5)
      expect(middle![0]![0]!).toBeLessThan(warm![0]![0]!)
      expect(middle![0]![0]!).toBeGreaterThan(cool![0]![0]!)
      expect(cool![0]![2]! - warm![0]![2]!).toBeGreaterThan(10)
      // Closed sky, a horizontal bent normal and an unbaked panel ignore the changing zenith.
      expect(middle!.slice(2)).toEqual(warm!.slice(2))
      expect(cool!.slice(2)).toEqual(warm!.slice(2))
    }
  })
