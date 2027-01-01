import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './shadows-water-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./shadows-water-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' switches sun maps, lamp shadows and water in place', async ({ page }, info) => {
    test.setTimeout(300000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.U2D_BOARD_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    const frames = Object.fromEntries(
      board.results.map(({ key, png, width, height, presented }) => {
        writeFileSync(join(directory, api + '-' + key + '.png'), Buffer.from(png, 'base64'))
        return [
          api + '/shadows-water-board/' + key,
          { status: 'provisional', unit: 'U2d', renderer: api, width, height, presented },
        ]
      }),
    )
    writeFileSync(join(directory, api + '.json'), JSON.stringify(frames, null, 2) + '\n')
    expect(errors).toEqual([])
    expect(board.api).toBe(api)
    expect(board.problems).toEqual([])
    expect(board.remaining).toEqual([])
    expect(board.results).toHaveLength(26)
    for (const pixels of board.pillars) expect(pixels, 'floor behind each pillar').toBeGreaterThan(100)
    for (const ratio of board.walls) expect(ratio, 'back wall beside each lamp').toBeGreaterThanOrEqual(0.9)
    for (const { ratio, maxLoss } of board.litSurfaces) {
      expect(ratio, 'unobstructed surface').toBeCloseTo(1, 2)
      expect(maxLoss, 'no individual shadow stripes').toBeLessThanOrEqual(6)
    }
    for (const { key, nodes, orphaned, darkened, changed, alpha, clipped } of board.results) {
      const name = key.slice(key.indexOf('-') + 1)
      const physical = key.startsWith('physical')
      const cascades = physical && api === 'webgl2' ? ['shadow-cascade-1'] : ['shadow-cascade-1', 'shadow-cascade-2']
      const sun =
        name === 'off' || name === 'lamp-only' ? [] : name === 'local' || name === 'cascades' ? cascades : ['shadow']
      const local = ['local', 'lamp-only', 'map-local'].includes(name) ? ['shadow-local-1'] : []
      expect(
        nodes.filter((node) => node.startsWith('shadow')),
        key,
      ).toEqual([...sun, ...local])
      expect(orphaned, key).toEqual([])
      expect(alpha, key).toBe(255)
      if (['map', 'cascades', 'local', 'lamp-only', 'map-local'].includes(name))
        expect(darkened, key).toBeGreaterThan(40)
      if (physical) continue
      const wet = name.endsWith('-water')
      expect(
        nodes.filter((node) => node === 'colour-copy' || node === 'clear-and-water'),
        key,
      ).toEqual(wet ? ['colour-copy', 'clear-and-water'] : [])
      if (wet) {
        expect(changed, key).toBeGreaterThan(5000)
        expect(clipped, key).toBe(0)
      }
      if (name.endsWith('-restored')) expect(changed, key).toBe(0)
    }
  })
