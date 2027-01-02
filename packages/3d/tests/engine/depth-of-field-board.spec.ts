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
      expect(find('narrow').centreChanges, lighting).toBe(0)
      expect(find('subpixel').centreChanges, lighting).toBe(0)
      expect(find('off').bytes).toEqual(base.bytes)
      expect(find('restored').bytes).toEqual(base.bytes)
      expect(find('restored').textures).toBe(base.textures)
      expect(find('off').ran).toBeUndefined()
      for (const mode of ['off', 'play', 'neutral', 'resume', 'resized', 'restored']) {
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
      for (const mode of ['middle', 'narrow']) {
        const row = find(mode)
        expect(row.fringe!.outside, lighting + mode).toBe(0)
        expect(row.fringe!.increase, lighting + mode).toBeLessThanOrEqual(10)
        const hdr = lighting === 'physical' && api === 'webgpu'
        expect(row.format).toBe(hdr ? 'rgba16float' : 'rgba8unorm')
      }
      const parallel = find('orthographic')
      expect(parallel.ran).toBe(true)
      expect(parallel.contrast[1]!).toBeGreaterThan(find('ortho-base').contrast[1]! * 0.9)
      expect(parallel.contrast[0]!).toBeLessThan(find('ortho-base').contrast[0]! * 0.7)
      if (lighting === 'painted' || (lighting === 'physical' && api === 'webgpu')) {
        const prefix = lighting === 'painted' ? 'hdr-' : ''
        const sharp = find(prefix + 'off')
        const wide = find(prefix + 'middle')
        const narrow = find(prefix + 'narrow')
        const meter = find('hdr-off').meter
        expect(meter).toBeGreaterThan(0)
        expect(find('hdr-middle').meter).toBe(meter)
        expect(find('hdr-narrow').meter).toBe(meter)
        expect(find('hdr-resume').presented).toBe(find('hdr-off').presented)
        expect(wide.format).toBe('rgba16float')
        expect(sharp.highlights).toBe(16)
        expect(narrow.highlights).toBeGreaterThan(sharp.highlights)
        expect(wide.highlights).toBeGreaterThan(narrow.highlights * 4)
        if (lighting === 'physical') {
          expect(sharp.disc.area).toBeLessThanOrEqual(25)
          expect(narrow.disc.area).toBeGreaterThan(sharp.disc.area)
        }
        expect(wide.disc.area).toBeGreaterThan(narrow.disc.area * 4)
        expect(wide.disc.radius).toBeGreaterThan(narrow.disc.radius * 2)
        expect(wide.disc.overlap).toBeGreaterThanOrEqual(0.95)
        for (const row of [wide, narrow]) expect(row.energy / sharp.energy).toBeCloseTo(1, 2)
        expect(wide.disc.holes).toBe(0)
        expect(wide.disc.outside).toBe(0)
        expect(find(prefix + 'resume').presented).toBe(sharp.presented)
        const focus = wide.order.indexOf('depth-of-field')
        for (const pass of prefix ? ['exposure', 'bloom-down-1', 'composite'] : ['composite'])
          expect(wide.order.indexOf(pass)).toBeGreaterThan(focus)
      }
      for (const plane of [0, 2]) {
        const wide = find('middle')
        expect(find('narrow').contrast[plane]!).toBeGreaterThan(wide.contrast[plane]! + 10)
        expect(Math.abs(wide.brightness[plane]! - base.brightness[plane]!)).toBeLessThanOrEqual(10)
      }
    }
    for (const row of board.results) {
      expect(row.alpha).toBe(255)
      expect(row.invalid).toBe(0)
    }
    const shaders: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-6.snap', 'utf8'))
    expect(board.lines.length).toBeGreaterThan(0)
    expect(board.lines).toEqual(shaders.filter((line) => line.startsWith(api + ' | depth-of-field | ')))
  })
