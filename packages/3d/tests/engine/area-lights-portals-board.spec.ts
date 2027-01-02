import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './area-lights-portals-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./area-lights-portals-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  for (const finish of ['diffuse', 'glossy'] as const)
    test(api + ' draws ' + finish + ' rectangular area lights', async ({ page }, info) => {
      test.setTimeout(180000)
      const errors = await openRenderPage(page, fixture)
      const board = await run<typeof Checks, typeof finish>(page, finish, api)
      const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
      mkdirSync(directory, { recursive: true })
      writeFileSync(
        join(directory, api + '-' + finish + '.json'),
        JSON.stringify(board.results.map(({ png: _png, ...row }) => row)),
      )
      for (const row of board.results)
        writeFileSync(join(directory, [api, finish, row.mode].join('-') + '.png'), Buffer.from(row.png, 'base64'))
      expect(errors).toEqual([])
      expect(board.problems).toEqual([])
      expect(board.api).toBe(api)
      expect(board.released).toEqual({ buffers: 0, textures: 0 })
      const [baseline, off, empty, wide, tall, back, cap, both, reset, vintage, point] = board.results
      for (const neutral of [off, empty, back, reset])
        expect(neutral!.presented, neutral!.mode).toBe(baseline!.presented)
      expect(wide!.centre).toBeGreaterThan(10)
      expect(tall!.centre).toBeGreaterThan(10)
      const ratio = finish === 'glossy' ? 4 : 1.35
      expect(wide!.across).toBeGreaterThan(wide!.down * ratio)
      expect(tall!.down).toBeGreaterThan(tall!.across * ratio)
      expect(cap!.presented).toBe(wide!.presented)
      expect(both!.presented).not.toBe(cap!.presented)
      expect(vintage!.presented).toBe(point!.presented)
      expect(vintage!.trace).toBe('area lowered')
      expect(point!.trace).toBeUndefined()
    })
