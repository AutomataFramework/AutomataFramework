import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './spot-cookies-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./spot-cookies-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' shades spot cones with profiles and projected cookies', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const limits = await run<typeof Checks, 'limits'>(page, 'limits', api)
    expect(limits.direct).toEqual(['DIRECT_LAMPS'])
    expect(limits.checks, 'front, behind, zero distance, outside tile').toEqual([255, 255, 255, 255])
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, api + '.json'), JSON.stringify(board.results.map(({ png: _png, ...row }) => row)))
    for (const row of board.results)
      writeFileSync(join(directory, [api, row.lighting, row.mode].join('-') + '.png'), Buffer.from(row.png, 'base64'))
    expect(errors).toEqual([])
    expect(board.problems).toEqual([])
    expect(board.api).toBe(api)
    expect(board.released).toEqual({ buffers: 0, textures: 0 })
    for (const lighting of ['physical', 'retro', 'painted']) {
      const rows = board.results.filter((row) => row.lighting === lighting)
      const [point, cone, inner, outer, off, empty, profile, cookie, both, reset, sixteen, overflow] = rows
      if (lighting === 'physical') {
        for (const row of rows) expect(row.clipped, row.mode).toBe(0)
        expect(cone!.centre - profile!.centre).toBeGreaterThan(20)
        expect(cone!.upperRight - cookie!.upperRight).toBeGreaterThan(15)
        expect(cone!.lowerLeft - cookie!.lowerLeft).toBeGreaterThan(15)
      }
      expect(point!.presented, lighting).not.toBe(sixteen!.presented)
      expect(point!.mean, lighting).toBeGreaterThan(cone!.mean)
      expect(cone!.presented).not.toBe(point!.presented)
      expect(inner!.mean).toBeGreaterThan(cone!.mean)
      expect(outer!.mean).toBeLessThan(cone!.mean)
      for (const plain of [off, empty, reset, overflow]) expect(plain!.presented, lighting).toBe(cone!.presented)
      expect(profile!.centre, lighting).toBeLessThan(cone!.centre)
      expect(cookie!.upperRight).toBeLessThan(cone!.upperRight)
      expect(cookie!.lowerLeft).toBeLessThan(cone!.lowerLeft)
      expect(cone!.upperRight - cookie!.upperRight).toBeGreaterThan(cone!.upperLeft - cookie!.upperLeft)
      expect(cone!.lowerLeft - cookie!.lowerLeft).toBeGreaterThan(cone!.lowerRight - cookie!.lowerRight)
      expect(both!.mean).toBeLessThan(cookie!.mean)
      expect(sixteen!.mean).toBeLessThan(cone!.mean)
      expect(sixteen!.dropped).toEqual([])
      expect(overflow!.dropped).toEqual(['beam'])
    }
  })
