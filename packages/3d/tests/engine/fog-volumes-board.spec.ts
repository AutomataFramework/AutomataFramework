import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './fog-volumes-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const shaders: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-1.snap', 'utf8'))
const fixture = new URL('./fog-volumes-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' blends local fog in the courtyard', async ({ page }, info) => {
    test.setTimeout(300000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, api + '.json'), JSON.stringify(board.results.map(({ png: _png, ...row }) => row)))
    for (const row of board.results)
      writeFileSync(
        join(directory, [api, row.lighting, row.path, row.mode].join('-') + '.png'),
        Buffer.from(row.png, 'base64'),
      )
    writeFileSync(join(directory, api + '-shaders.json'), JSON.stringify(board.lines))
    expect(errors).toEqual([])
    expect(board.problems).toEqual([])
    expect(board.api).toBe(api)
    expect(board.lines).toEqual(shaders.filter((line) => line.startsWith(api + ' | volumes ')))
    expect(board.results).toHaveLength(api === 'webgpu' ? 63 : 42)
    for (const row of board.results) {
      const { lighting, path, mode } = row
      const name = [api, lighting, path, mode].join('-')
      const find = (key: string) =>
        board.results.find((r) => r.lighting === lighting && r.path === path && r.mode === key)!
      if (mode === 'off' || mode === 'empty') {
        expect(row.nodes, name).not.toContain('fog-volumes')
        expect(row.png === find('empty').png, name).toBe(true)
        continue
      }
      expect(row.nodes, name).toContain('fog-volumes')
      if (path === 'froxel') expect(row.nodes, name).toContain('atmosphere')
      if (mode === 'outer') continue
      const reference = find(mode === 'replace' ? 'outer' : 'off')
      if (mode === 'cone') expect(row.lower, name).toBeGreaterThan(row.upper + 50)
      if (mode === 'box')
        expect(row.dropped, name).toEqual(path === 'froxel' ? ['far-8'] : ['far-8', 'far-7', 'far-6', 'far-5', 'far-4'])
      if (mode === 'replace') {
        expect(row.window - reference.window, name).toBeGreaterThan(10)
        const clear = find('off')
        for (const point of ['sky', 'pillar'] as const) {
          const outer = reference[point]
          const span = clear[point].green - outer.green
          const fraction = span ? (row[point].green - outer.green) / span : 0
          const expected = outer.red + fraction * (clear[point].red - outer.red)
          expect(Math.abs(row[point].red - expected), name + ' ' + point).toBeLessThan(2)
        }
      } else {
        const redness = (sample: typeof row) => sample.centre[0]! - sample.centre[1]!
        expect(redness(row) - redness(reference), name).toBeGreaterThan(80)
      }
      expect(Math.abs(row.outside[0]! - reference.outside[0]!), name).toBeLessThan(5)
    }
  })
