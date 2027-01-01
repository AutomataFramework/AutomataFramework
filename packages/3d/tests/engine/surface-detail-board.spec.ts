import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './surface-detail-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  for (const lighting of ['physical', 'retro', 'painted'] as const)
    test(api + ' ' + lighting + ' shifts, filters and projects surface textures', async ({ page }, info) => {
      test.setTimeout(240000)
      const errors = await openRenderPage(page, new URL('./surface-detail-board.ts', import.meta.url))
      const {
        renderer,
        width,
        height,
        results,
        probes: readbacks,
        stripes,
        seams,
        detailDifference,
      } = await page.evaluate(
        ({ backend, mode }) => (globalThis as unknown as { checks: typeof Checks }).checks.board(backend, mode),
        { backend: api, mode: lighting },
      )
      const probes = readbacks.map((row) => row.map((value) => value + 0))
      const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
      mkdirSync(directory, { recursive: true })
      for (const { name, png, ...sample } of results) {
        const path = join(directory, [api, lighting, 'surface', name].join('-'))
        writeFileSync(path + '.png', Buffer.from(png, 'base64'))
        writeFileSync(path + '.json', JSON.stringify({ renderer, width, height, ...sample }))
      }
      expect(errors).toEqual([])
      for (const [centre, above, below] of stripes)
        expect(centre!, JSON.stringify(stripes)).toBeGreaterThan(Math.max(above!, below!) + 10)
      for (const [level, x, y] of seams) {
        expect(level).toBeCloseTo(1)
        expect(x).toBeCloseTo(1)
        expect(y).toBeCloseTo(0)
      }
      expect(probes.slice(4).map((row) => row.slice(11, 14))).toEqual([
        [0, 2, 1],
        [1, 0, 2],
        [1, 2, 0],
      ])
      expect(probes[0]![14]).toBe(2)
      expect(renderer).toBe(api)
      for (const [shift, zero, weight] of probes) {
        expect(Number.isFinite(shift)).toBe(true)
        expect(zero).toBe(0)
        expect(weight).toBeCloseTo(1)
      }
      expect(probes[0]![0]).toBeCloseTo(-1.25)
      expect(probes[1]![0]).toBe(0)
      expect(probes[0]).toEqual(probes[3])
      expect(probes[0]!.slice(3, 5)).toEqual([0.8069612979888916, 0.6183533072471619])
      expect(probes[2]!.slice(3, 5)).toEqual([0.6790432929992676, 0.4062901735305786])
      expect(probes[4]![0]).toBe(0)
      expect(Math.abs(probes[0]![7]!)).toBe(0)
      expect(probes[0]!.slice(8, 11)).toEqual([2, 1.5, 1])
      expect(probes.slice(4).map((row) => row.slice(5, 7))).toEqual([
        [4, 3],
        [2, 4],
        [2, 3],
      ])
      const frame = (key: string) => results.find(({ name }) => key === name)!
      expect(frame('defaults').presented).toBe(frame('off').presented)
      expect(frame('parallax').difference).toBeGreaterThan(1)
      expect(frame('detail').difference).toBeGreaterThan(3)
      if (api === 'webgl2' && lighting === 'physical') expect(detailDifference).toBeLessThan(3)
      expect(frame('faded').presented).toBe(frame('far').presented)
      expect(frame('triplanar').difference).toBeGreaterThan(3)
      expect(frame('triplanar').presented).toBe(frame('restored').presented)
      expect(frame('broken').period).toBeGreaterThan(frame('off').period + 3)
    })
