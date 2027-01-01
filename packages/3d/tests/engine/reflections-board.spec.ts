import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './reflections-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./reflections-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ' reflects the pillar only on the smooth floor', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const { results, problems, api: backend } = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const row of results)
      writeFileSync(
        join(directory, [api, 'reflections', row.lighting, row.mode].join('-') + '.png'),
        Buffer.from(row.png, 'base64'),
      )
    writeFileSync(
      join(directory, api + '-reflections.json'),
      JSON.stringify(results.map(({ png: _png, ...row }) => row)),
    )
    expect(backend).toBe(api)
    expect(errors).toEqual([])
    expect(problems).toEqual([])
    for (const lighting of ['physical', 'retro', 'painted']) {
      const [baseline, off, screen, environment, contact] = results.filter((row) => row.lighting === lighting)
      expect(off!.presented).toBe(baseline!.presented)
      expect(screen!.matte).toEqual(off!.matte)
      // Painted light gains its first sky sheen when reflections are enabled.
      if (lighting === 'painted') expect(screen!.miss.blue).toBeGreaterThan(off!.miss.blue)
      else expect(screen!.miss).toEqual(off!.miss)
      expect(screen!.glossy.red).toBeGreaterThan(off!.glossy.red + 40)
      for (const row of contact ? [screen!, environment!, contact] : [screen!, environment!]) {
        const { tail } = row.reflection
        const drops = tail.slice(1).map((red, index) => tail[index]! - red)
        expect(tail[0]!).toBeGreaterThan(tail.at(-1)! + 40)
        expect(Math.max(...drops), lighting + ' ' + row.mode).toBeLessThan(80)
        expect(row.active).toBe('screen')
        expect(row.orphaned).toEqual([])
        expect(row.glossy.red, lighting).toBeGreaterThan(row.glossy.blue + 20)
        expect(row.miss.darkest).toBeGreaterThan(0)
      }
      if (lighting === 'retro' || (lighting === 'physical' && api === 'webgpu')) {
        const footprint = contact!.reflection
        expect(Math.abs(footprint.pixels - screen!.reflection.pixels)).toBeLessThanOrEqual(12)
        expect(footprint.side).toBeGreaterThan(footprint.blue + 20)
        if (lighting === 'physical') expect(footprint.side).toBeLessThan(contact!.glossy.red - 50)
        expect(contact!.steps).toBe(8)
        expect(contact!.darkened, lighting).toBeGreaterThan(0)
        expect(contact!.matte).toEqual(screen!.matte)
      }
      expect(environment!.miss.blue).toBeGreaterThan(environment!.miss.red + 25)
    }
  })
}
