import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { decodePng } from '../../../art/src/lib/png.ts'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './motion-blur-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

const fixture = new URL('./motion-blur-board.ts', import.meta.url)
const pixels = (png: string) => decodePng(Buffer.from(png, 'base64')).rgba
function difference(left: string, right: string) {
  const first = pixels(left),
    next = pixels(right)
  let total = 0
  for (let y = 145; y < 215; y++)
    for (let x = 265; x < 375; x++) {
      const index = (y * 640 + x) * 4
      total += Math.abs(first[index]! - next[index]!)
    }
  return total
}

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' gathers motion only for the selected camera shots', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, api + '.json'), JSON.stringify(board.results.map(({ png: _png, ...row }) => row)))
    for (const row of board.results)
      writeFileSync(join(directory, [api, row.lighting, row.mode].join('-') + '.png'), Buffer.from(row.png, 'base64'))
    expect(errors).toEqual([])
    expect(board.api).toBe(api)
    expect(board.problems).toEqual([])
    expect(board.released).toEqual({ buffers: 0, textures: 0 })
    for (const row of board.results) expect(row.invalid, row.lighting + row.mode).toBe(0)
    for (const lighting of ['physical', 'retro', 'painted']) {
      const find = (mode: string) => board.results.find((row) => row.lighting === lighting && row.mode === mode)!
      const baseline = find('baseline')
      expect(find('off').allocated).toEqual(baseline.allocated)
      expect(find('off').draws).toBeUndefined()
      expect(find('play').draws).toBe(0)
      expect(find('play').native).toBe(baseline.native)
      expect(find('reduced').reason).toMatch(/less motion/i)
      expect(find('reduced').effective).toBe('off')
      for (const mode of ['off', 'play', 'reduced', 'static'])
        expect(find(mode).presented, lighting + mode).toBe(baseline.presented)
      for (const mode of ['photo', 'cutscene', 'moving']) {
        expect(find(mode).draws).toBe(1)
        expect(difference(baseline.png, find(mode).png), lighting + mode).toBeGreaterThan(1000)
      }
      expect(find('temporal').draws).toBe(1)
      expect(difference(find('temporal-off').png, find('temporal').png)).toBeGreaterThan(1000)
      const reference = find('reference').png
      expect(difference(reference, find('slow').png)).toBeGreaterThan(difference(reference, find('fast').png) * 2)
    }
  })
