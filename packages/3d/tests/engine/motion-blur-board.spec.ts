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

function luma(bytes: Uint8Array, x: number, y: number) {
  const index = (y * 640 + x) * 4
  return bytes[index]! * 0.2126 + bytes[index + 1]! * 0.7152 + bytes[index + 2]! * 0.0722
}

function darkPixels(reference: string, moving: string) {
  const baseline = pixels(reference)
  const frame = pixels(moving)
  expect(luma(baseline, 240, 180)).toBeGreaterThan(luma(baseline, 320, 180))
  let dark = 0
  // The box ends both moves at the same position. Sample unobstructed sky beside it on each scanline.
  for (let y = 0; y < 360; y++) {
    const sky = luma(baseline, 240, y)
    for (let x = 260; x < 380; x++) if (luma(frame, x, y) < Math.min(luma(baseline, x, y), sky) - 2) dark++
  }
  return dark
}

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' gathers motion only for the selected camera shots', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const sky = await run<typeof Checks, 'openSky'>(page, 'openSky', api)
    expect(sky.api).toBe(api)
    expect(sky.problems).toEqual([])
    expect(sky.released).toEqual({ buffers: 0, textures: 0 })
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, api + '.json'), JSON.stringify(board.results.map(({ png: _png, ...row }) => row)))
    for (const row of [...board.results, ...sky.results])
      writeFileSync(join(directory, [api, row.lighting, row.mode].join('-') + '.png'), Buffer.from(row.png, 'base64'))
    expect(errors).toEqual([])
    expect(board.api).toBe(api)
    expect(board.problems).toEqual([])
    expect(board.released).toEqual({ buffers: 0, textures: 0 })
    for (const row of board.results) expect(row.invalid, row.lighting + row.mode).toBe(0)
    for (const lighting of ['physical', 'retro', 'painted']) {
      const skyFrame = (mode: string) => sky.results.find((row) => row.lighting === lighting && row.mode === mode)!
      const referenceSky = skyFrame('sky-baseline')
      for (const mode of ['sky-static', 'sky-resize', 'sky-moving', 'sky-camera']) {
        const row = skyFrame(mode)
        expect(row.draws).toBe(1)
        expect(row.invalid).toBe(0)
        if (mode === 'sky-static' || mode === 'sky-resize')
          expect(row.presented, lighting + mode).toBe(referenceSky.presented)
        else expect(darkPixels(referenceSky.png, row.png), lighting + mode).toBe(0)
      }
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
      const play = find('temporal-bloom-play')
      expect(play.draws).toBe(0)
      const low = api === 'webgl2' && lighting === 'physical'
      expect(play.hdr).toBe(!low)
      if (!low)
        expect(play.chain).toEqual([
          ['temporal-aa', 1],
          ['motion-blur', 0],
          ['bloom-down-1', 1],
          ['composite', 1],
        ])
      expect(play.presented, lighting + ' bloom bypass').toBe(find('temporal-bloom-off').presented)
      expect(find('temporal').draws).toBe(1)
      expect(difference(find('temporal-off').png, find('temporal').png)).toBeGreaterThan(1000)
      const reference = find('reference').png
      expect(difference(reference, find('slow').png)).toBeGreaterThan(difference(reference, find('fast').png) * 2)
    }
  })
