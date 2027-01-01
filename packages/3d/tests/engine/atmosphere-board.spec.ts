import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './atmosphere-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./atmosphere-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' switches sky, fog and clouds in the courtyard', async ({ page }, info) => {
    test.setTimeout(300000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)

    expect(errors).toEqual([])
    expect(board.problems).toEqual([])
    expect(board.api).toBe(api)
    expect(board.results).toHaveLength(36)
    for (const [channel, density] of [0.2, 0.2 * Math.exp(-0.5)].entries()) {
      const levels = new Set<number>()
      let error = 0,
        step = 0
      for (let x = 0; x < 512; x++) {
        const index = x * 4 + channel
        const expected = 255 * (1 - Math.exp((-density * 12 * (x + 0.5)) / 512))
        const value = board.ramp[index]!
        levels.add(value)
        error = Math.max(error, Math.abs(value - expected))
        if (x) step = Math.max(step, Math.abs(value - board.ramp[index - 4]!))
      }
      expect(error).toBeLessThanOrEqual(1)
      expect(step).toBeLessThanOrEqual(2)
      expect(levels.size).toBeGreaterThan(180)
    }
    const directory = process.env.U2E_BOARD_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const row of board.results) {
      const name = [api, row.lighting, row.post, row.mode].join('-')
      writeFileSync(join(directory, name + '.png'), Buffer.from(row.png, 'base64'))
    }
    writeFileSync(join(directory, api + '.json'), JSON.stringify(board.results.map(({ png: _png, ...row }) => row)))
    for (const row of board.results) {
      const { lighting, post, mode, sky, floor } = row
      const name = [api, lighting, post, mode].join('-')
      const find = (key: string) =>
        board.results.find((entry) => entry.lighting === lighting && entry.post === post && entry.mode === key)!
      expect(row.alpha, name).toBe(255)
      expect(row.orphaned, name).toEqual([])
      expect(row.nodes, name).toContain('forward')
      expect(row.levels, name).toBeGreaterThan(50)
      if (mode === 'scattering') {
        expect(row.ramp.flat, name).toBeLessThan(10)
        expect(row.ramp.step, name).toBeLessThanOrEqual(4)
      }
      if (api === 'webgpu' && mode === 'combined') expect(row.settledSteps, name).toBe(2)
      if (mode === 'gradient') expect(row.png === find('gradient').png, name).toBe(true)
      if (mode === 'scattering' || mode === 'combined') {
        expect(row.nodes, name).toContain('sky-cube')
        expect(sky.colours, name).toBeGreaterThan(32)
        expect(Math.abs(sky.mean - find('gradient').sky.mean), name).toBeGreaterThan(2)
        if (mode === 'scattering' && lighting === 'retro')
          expect(Math.abs(floor.mean - find('gradient').floor.mean), name).toBeGreaterThan(1)
      }
      if (mode === 'height') {
        const other = find(lighting === 'physical' ? 'distance' : 'gradient')
        expect(Math.abs(floor.mean - other.floor.mean), name).toBeGreaterThan(1)
      }
      if (mode === 'froxel') {
        if (api === 'webgpu') {
          expect(row.nodes, name).toContain('atmosphere')
          expect(Math.abs(floor.mean - find('height').floor.mean), name).toBeGreaterThan(1)
          if (post === 'film') expect(Math.abs(sky.mean - find('height').sky.mean), name).toBeGreaterThan(0.5)
        } else {
          expect(row.lowered, name).toContainEqual(expect.objectContaining({ pass: 'volumetricFog', to: 'analytic' }))
          expect(row.png === find('height').png, name).toBe(true)
        }
      }
      if (mode === 'volume' || mode === 'layer') {
        const gradient = find('gradient')
        for (const [index, value] of row.gaps.entries())
          expect(Math.abs(value - gradient.gaps[index]!), name).toBeLessThanOrEqual(4)
        expect(sky.mean - gradient.sky.mean, name).toBeGreaterThan(1)
        if (mode === 'volume') {
          if (api === 'webgpu') expect(Math.abs(sky.mean - find('layer').sky.mean), name).toBeGreaterThan(2)
          if (api === 'webgl2')
            expect(row.lowered, name).toContainEqual(expect.objectContaining({ pass: 'clouds', to: 'layer' }))
          expect(row.png === find('layer').png, name).toBe(api === 'webgl2')
        }
      }
    }
  })

test('film sky scatters ambient light and retains froxel history until a photo', async ({ page }) => {
  const errors = await openRenderPage(page, fixture)
  const results = await run<typeof Checks, 'nightFog'>(page, 'nightFog', 'webgpu')
  expect(errors).toEqual([])
  for (const { lighting, hdr, lit, blended, dark } of results) {
    const name = lighting + (hdr ? ' HDR' : ' LDR')
    expect(lit[0]!, name).toBeGreaterThan(80)
    expect(Math.max(lit[1]!, lit[2]!), name).toBeLessThan(20)
    expect(blended[0]!, name).toBeGreaterThan(lit[0]! * 0.8)
    expect(blended[0]!, name).toBeLessThan(lit[0]!)
    expect(Math.max(...dark), name).toBeLessThan(10)
  }
})
