import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './environment-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./environment-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ' lights metal and matte surfaces from both float formats', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const { results, problems, api: backend } = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const row of results)
      writeFileSync(join(directory, [api, row.lighting, row.mode].join('-') + '.png'), Buffer.from(row.png, 'base64'))
    writeFileSync(join(directory, api + '.json'), JSON.stringify(results.map(({ png: _png, ...row }) => row)))
    expect(backend).toBe(api)
    expect(errors).toEqual([])
    expect(problems).toEqual([])
    const [full, half, weak] = results.filter((row) => row.mode.startsWith('baked'))
    expect(half!.matte.sum).toBeCloseTo(weak!.matte.sum, 0)
    expect(full!.matte.sum).toBeGreaterThan(half!.matte.sum + 5)
    for (const lighting of ['physical', 'retro', 'painted']) {
      const [baseline, map, turned, strong, other, reset] = results.filter((row) => row.lighting === lighting)
      expect(reset!.presented, lighting).toBe(baseline!.presented)
      expect(map!.png === baseline!.png, lighting).toBe(false)
      for (const surface of ['metal', 'matte'] as const) {
        const colour = map![surface]
        const opposite = turned![surface]
        const label = lighting + ' ' + surface
        expect((colour.red - colour.blue) * (opposite.red - opposite.blue), label).toBeLessThan(0)
        expect(strong![surface].sum, label).toBeGreaterThan(colour.sum + 5)
        expect(other![surface].green, label).toBeGreaterThan(colour.green + 10)
      }
    }
  })
}

for (const [mode, hidden] of [
  ['manual filtering', ['OES_texture_float_linear', 'OES_texture_half_float_linear']],
  ['eight-bit targets', ['EXT_color_buffer_float', 'EXT_color_buffer_half_float']],
] as const) {
  test('webgl2 samples panoramas with ' + mode, async ({ page }) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture, hidden)
    const { results, problems } = await run<typeof Checks, 'board'>(page, 'board', 'webgl2')
    expect(errors).toEqual([])
    expect(problems).toEqual([])
    for (const row of results) {
      const lowered = row.lowered.some((entry) => entry.reason === 'environment lowered')
      expect(lowered).toBe(mode === 'eight-bit targets' && row.mode !== 'default')
      if (row.mode === 'hdr') expect(row.matte.blue).toBeGreaterThan(row.matte.red)
      if (row.mode === 'hdr-turned') expect(row.matte.red).toBeGreaterThan(row.matte.blue)
    }
  })
}
