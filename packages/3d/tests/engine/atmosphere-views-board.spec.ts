import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { decodePng } from '../../../art/src/lib/png.ts'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './atmosphere-views-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const red = (rgb: number[]) => rgb[0]! - rgb[1]!
const pixels = (png: string) => decodePng(Buffer.from(png, 'base64')).rgba
const peak = (image: Uint8Array, index: number) => Math.max(image[index]!, image[index + 1]!, image[index + 2]!)

function checkExposure(clear: string, monitor: string, bright: string, dark: string) {
  const reference = pixels(clear)
  const yard = pixels(monitor)
  const light = pixels(bright)
  const shade = pixels(dark)
  let clipped = 0
  let black = 0
  let monitorDelta = 0
  let gain = 0
  let channels = 0
  for (let y = 0; y < 180; y++) {
    for (let x = 0; x < 320; x++) {
      const index = (y * 320 + x) * 4
      if (x >= 88 && x < 232 && y >= 50 && y < 130) {
        for (let channel = index; channel < index + 3; channel++) {
          monitorDelta += Math.abs(light[channel]! - yard[channel]!) + Math.abs(shade[channel]! - yard[channel]!)
        }
        continue
      }
      if (peak(reference, index) < 255 && peak(light, index) === 255) clipped++
      if (peak(shade, index) === 0) black++
      for (let channel = index; channel < index + 3; channel++) gain += light[channel]! - reference[channel]!
      channels += 3
    }
  }
  expect(clipped).toBe(0)
  expect(black).toBe(0)
  expect(monitorDelta).toBe(0)
  expect(gain / channels).toBeGreaterThan(10)
}

const fixture = new URL('./atmosphere-views-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' keeps the yard fog on the monitor and exposes each camera independently', async ({ page }, info) => {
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
    const { outside, monitorInside, mainInside, stoppedDown } = board
    expect(monitorInside.room).toEqual(outside.room)
    expect(red(monitorInside.yard)).toBeGreaterThan(red(outside.yard) + 20)
    expect(mainInside.yard).toEqual(outside.yard)
    expect(red(mainInside.room)).toBeGreaterThan(red(outside.room) + 20)
    expect(outside.room[1]!).toBeGreaterThan(stoppedDown.room[1]! + 20)
    expect(stoppedDown.yard).toEqual(outside.yard)
    for (const lighting of ['physical', 'retro', 'painted']) {
      const find = (mode: string) => board.results.find((row) => row.lighting === lighting && row.mode === mode)!
      const clear = find('clear'),
        monitor = find('monitor')
      expect(find('reverse').yard).toEqual(clear.yard)
      expect(red(find('reverse').room)).toBeGreaterThan(red(clear.room) + 20)
      expect(monitor.room).toEqual(clear.room)
      expect(red(monitor.yard)).toBeGreaterThan(red(clear.yard) + 20)
      expect(red(monitor.screen)).toBeGreaterThan(red(clear.screen) + 20)
      expect(find('outside').presented).toBe(monitor.presented)
      expect(red(find('inside').room)).toBeGreaterThan(red(find('fade').room))
      expect(red(find('fade').room)).toBeGreaterThan(red(monitor.room))
      const bright = find('bright'),
        dark = find('dark')
      checkExposure(clear.png, monitor.png, bright.png, dark.png)
      for (const { room } of [clear, bright, dark]) expect(room[1]!).toBeGreaterThan(Math.max(room[0]!, room[2]!))
      expect(Math.max(...bright.room)).toBeLessThanOrEqual(247)
      expect(Math.max(...dark.room)).toBeGreaterThanOrEqual(8)
      expect(bright.room[1]!).toBeGreaterThan(dark.room[1]! + 20)
      expect(bright.yard).toEqual(dark.yard)
      expect(bright.yard).toEqual(monitor.yard)
    }
  })
