import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './depth-of-field-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./depth-of-field-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' resolves near, middle and far focal planes across all three looks', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, api + '.json'), JSON.stringify(board.results.map(({ png: _png, ...row }) => row)))
    writeFileSync(join(directory, api + '-shaders.json'), JSON.stringify(board.lines))
    for (const row of board.results)
      writeFileSync(join(directory, [api, row.lighting, row.mode].join('-') + '.png'), Buffer.from(row.png, 'base64'))
    expect(errors).toEqual([])
    expect(board.problems).toEqual([])
    expect(board.api).toBe(api)
    expect(board.released).toEqual({ buffers: 0, textures: 0 })
    for (const lighting of ['physical', 'retro', 'painted']) {
      const find = (mode: string) => board.results.find((row) => row.lighting === lighting && row.mode === mode)!
      const base = find('baseline')
      expect(find('off').bytes).toEqual(base.bytes)
      expect(find('restored').bytes).toEqual(base.bytes)
      expect(find('restored').textures).toBe(base.textures)
      expect(find('off').ran).toBeUndefined()
      for (const mode of ['off', 'play', 'neutral', 'resume', 'restored']) {
        expect(find(mode).presented, lighting + mode).toBe(base.presented)
        expect(find(mode).ran).toBeFalsy()
      }
      for (const [index, mode] of ['near', 'middle', 'far', 'cutscene', 'always'].entries()) {
        const row = find(mode)
        expect(row.ran, lighting + mode).toBe(true)
        for (const [plane, value] of row.contrast.entries()) {
          const ratio = value / base.contrast[plane]!
          const label = [lighting, mode, plane].join(' ')
          if (plane === (index < 3 ? index : 1)) expect(ratio, label).toBeGreaterThan(0.9)
          else expect(ratio, label).toBeLessThan(0.7)
        }
      }
      for (const plane of [0, 2])
        expect(find('narrow').contrast[plane]!).toBeGreaterThan(find('middle').contrast[plane]! + 10)
    }
    for (const row of board.results) {
      expect(row.alpha).toBe(255)
      expect(row.invalid).toBe(0)
    }
    const shaders: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-6.snap', 'utf8'))
    expect(board.lines.length).toBeGreaterThan(0)
    expect(board.lines).toEqual(shaders.filter((line) => line.startsWith(api + ' | ')))
  })
