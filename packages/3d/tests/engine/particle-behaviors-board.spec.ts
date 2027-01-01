import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './particle-behaviors-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./particle-behaviors-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const) {
  test(
    api + ' keeps sparks above the floor, trails their paths, pulls them and starts children at death',
    async ({ page }, info) => {
      test.setTimeout(240000)
      const errors = await openRenderPage(page, fixture)
      const board = await run<typeof Checks, 'board'>(page, 'board', api)
      const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
      mkdirSync(directory, { recursive: true })
      for (const row of board.results)
        writeFileSync(join(directory, [api, row.lighting, row.mode].join('-') + '.png'), Buffer.from(row.png, 'base64'))
      writeFileSync(
        join(directory, api + '-behaviors.json'),
        JSON.stringify(board.results.map(({ png: _png, ...row }) => row)),
      )
      expect(board.api).toBe(api)
      expect(errors).toEqual([])
      expect(board.problems).toEqual([])
      expect(board.released).toEqual({ buffers: 0, textures: 0 })
      for (const lighting of ['physical', 'retro', 'painted']) {
        const row = (mode: string) => board.results.find((r) => r.lighting === lighting && r.mode === mode)!
        const image = (mode: string) => row(mode).presented
        expect(image('trail')).toBe(image('replay'))
        expect(image('start')).toBe(image('still'))
        expect(image('still')).toBe(image('still-later'))
        expect(image('start')).not.toBe(image('empty'))
        if (api === 'webgl2') {
          expect(image('trail')).toBe(image('plain'))
          expect(image('child')).toBe(image('empty'))
          expect(image('attract')).toBe(image('repel'))
          continue
        }
        for (const mode of ['depth', 'height']) {
          expect(row(mode).y).toHaveLength(32)
          for (let index = 3; index < 32; index += 4) {
            expect(row(mode).y[index], lighting + mode).toBeGreaterThanOrEqual(0.07)
            expect(row(mode).y[index]).toBeLessThan(0.1)
            expect(row(mode + '-bounce').y[index]).toBeGreaterThan(0.2)
          }
          expect(image(mode)).not.toBe(image('empty'))
        }
        expect(image('trail')).not.toBe(image('plain'))
        expect(row('trail').x).toHaveLength(24)
        for (let segment = 1; segment < 6; segment++) {
          expect(row('start').x[4 * segment]).toBe(0)
          expect(row('trail').x[4 * segment + 3]).toBeCloseTo(0.5 - (segment - 0.5) * 0.15)
          expect(Math.abs(row('trail').y[4 * segment + 1]!)).toBeCloseTo(0.09)
        }
        function distances(mode: string) {
          const { x, y, z } = row(mode)
          return Array.from({ length: 64 }, (_, i) => {
            const index = i * 4 + 3
            return Math.hypot(x[index]! + 1, y[index]! - 1.55, z[index]!)
          })
        }
        expect(Math.max(...distances('attract'))).toBeLessThan(0.5)
        expect(Math.min(...distances('repel'))).toBeGreaterThan(1.5)
        expect(image('attract')).not.toBe(image('repel'))
        expect(row('birth').x).toHaveLength(16 * 4)
        expect(row('birth').x[3]).toBeCloseTo(0.5)
        expect(row('birth').pigment[1]).toBeGreaterThan(row('parent').pigment[1]!)
        expect(image('child')).not.toBe(image('birth'))
        expect(image('child')).not.toBe(image('empty'))
      }
    },
  )
}
