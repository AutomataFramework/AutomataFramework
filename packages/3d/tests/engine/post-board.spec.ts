import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import { screenWaterReference } from '../features/shaders/modern-water.ts'
import type * as Checks from './post-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./post-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' switches screen and film in place across all shading modes', async ({ page }, info) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const effects = await run<typeof Checks, 'effects'>(page, 'effects', api)
    expect(errors).toEqual([])
    expect(effects.errors).toEqual([])
    expect(effects.nodes).toEqual(expect.arrayContaining(['atmosphere', 'forward', 'ambient-occlusion']))
    expect(effects.sky).toEqual([0, 0, 0, 0])
    expect(effects.lit).toBe(true)
    const expected = screenWaterReference(0.5)
    expect(effects.water).toHaveLength(expected.length)
    expect(Math.max(...expected.map((value, i) => Math.abs(value - effects.water[i]!)))).toBeLessThanOrEqual(1)
    expect(board.api).toBe(api)
    expect(board.problems).toEqual([])
    const directory = process.env.U2B_BOARD_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    expect(board.results).toHaveLength(9)
    for (const [index, result] of board.results.entries()) {
      const { lighting, post, png, nodes, levels, alpha, mean, highlights, format, orphaned } = result
      const name = [api, lighting, post].join('-')
      writeFileSync(join(directory, name + '.png'), Buffer.from(png, 'base64'))
      const physical = lighting === 'physical'
      const low = physical && api === 'webgl2'
      const hdr = post === 'film' && !low
      const start = !physical
        ? ['shadow']
        : low
          ? ['shadow-cascade-1']
          : ['light-clusters', 'shadow-cascade-1', 'shadow-cascade-2']
      const middle =
        physical && !low
          ? ['colour-copy', 'clear-and-water']
          : !physical && hdr
            ? ['ambient-occlusion', 'colour-copy']
            : []
      const bloom = physical
        ? ['bloom-down-1', 'bloom-down-2', 'bloom-down-3', 'bloom-up-3', 'bloom-up-2', 'bloom-up-1']
        : ['bloom-down-1', 'bloom-up-1']
      const end = hdr ? ['temporal-aa', 'exposure', ...bloom, 'composite'] : [post === 'screen' ? 'screen' : 'present']
      expect(nodes, name).toEqual([...start, 'forward', ...middle, ...end])
      expect(orphaned, name).toEqual([])
      expect(format, name).toBe(hdr ? 'rgba16float' : 'rgba8unorm')
      if (!physical && post === 'film') {
        expect(result.skyColours, name).toBeGreaterThan(20)
        expect(result.sunlit, name).toBeGreaterThan(0)
        expect(result.darkened, name).toBeGreaterThan(0)
      }
      if (hdr) expect(highlights, name).toBeGreaterThan(10)
      expect(alpha, name).toBe(255)
      expect(mean, name).toBeGreaterThan(18)
      expect(mean, name).toBeLessThan(235)
      expect(levels, name).toBeGreaterThan(60)
      if (index % 3 === 1) expect(Math.abs(mean - board.results[index - 1]!.mean), name).toBeGreaterThan(1)
      if (index % 3 === 2) expect(png === board.results[index - 2]!.png, name).toBe(true)
    }
  })
