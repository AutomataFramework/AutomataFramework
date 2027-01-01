import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './light-volumes-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./light-volumes-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' clips beams, cones and halos at the courtyard walls', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const samples = await run<typeof Checks, 'samples'>(page, 'samples', api)
    expect(samples.flat().every(Number.isFinite)).toBe(true)
    const [apex, grazing, blocked, through] = samples
    expect(apex!.slice(0, 2)).toEqual([0, 1])
    expect(apex![2]).toBeCloseTo(Math.atan(5) * 5, 3)
    expect(grazing![2]).toBeCloseTo(0)
    expect(blocked![2]).toBe(0)
    expect(blocked![3]).toBe(0)
    expect(through![3]).toBeCloseTo(1)
    expect(through![4]).toBeCloseTo(0.8)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, api + '.json'), JSON.stringify(board.results.map(({ png: _png, ...row }) => row)))
    writeFileSync(join(directory, api + '-shaders.json'), JSON.stringify(board.lines))
    for (const row of board.results)
      writeFileSync(
        join(directory, [api, row.lighting, row.lens, row.mode].join('-') + '.png'),
        Buffer.from(row.png, 'base64'),
      )
    expect(errors).toEqual([])
    expect(board.problems).toEqual([])
    expect(board.api).toBe(api)
    expect(board.results).toHaveLength(42)
    for (const off of board.results.filter((row) => row.mode === 'off')) {
      const find = (mode: string) =>
        board.results.find((row) => row.lighting === off.lighting && row.lens === off.lens && row.mode === mode)!
      expect(off.draws).toBe(0)
      expect(find('door-closed').draws).toBe(0)
      expect(find('door-closed').png === off.png).toBe(true)
      expect(find('halo-occluded').png === off.png).toBe(true)
      for (const mode of ['beam', 'cone-open', 'halo-open']) {
        expect(find(mode).draws).toBe(1)
        expect(find(mode).mean).toBeGreaterThan(off.mean + 0.1)
      }
      expect(find('beam-hard').mean).toBeGreaterThan(find('beam').mean)
    }
    const shaders: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-7.snap', 'utf8'))
    expect(board.lines).toEqual(shaders.filter((line) => line.startsWith(api + ' | light volume ')))
  })
