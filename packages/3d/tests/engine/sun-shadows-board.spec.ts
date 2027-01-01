import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './sun-shadows-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./sun-shadows-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' caches sun depth, softens distant shadows and grounds posed bones', async ({ page }, info) => {
    test.setTimeout(300000)
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    const frames = Object.fromEntries(
      board.results.map(({ key, png, width, height, presented }) => {
        writeFileSync(join(directory, api + '-' + key + '.png'), Buffer.from(png, 'base64'))
        return [
          api + '/sun-shadows-board/' + key,
          { status: 'provisional', unit: 'M4B.5c', renderer: api, width, height, presented },
        ]
      }),
    )
    writeFileSync(join(directory, api + '.json'), JSON.stringify(frames, null, 2) + '\n')
    expect(errors).toEqual([])
    expect(board.api).toBe(api)
    const [empty, near, far, above] = board.samples
    expect(board.samples.flat().every(Number.isFinite)).toBe(true)
    expect(empty![0]).toBe(1)
    expect(near![0]).toBeGreaterThan(empty![0]!)
    expect(far![0]).toBeGreaterThan(near![0]!)
    // At a height of one metre the 0.162 m penumbra extends past the 0.12 m radius.
    const centre = (0.162 - 0.12) / (2 * 0.162)
    const visibility = 1 - 0.72 * (1 - centre ** 2 * (3 - 2 * centre))
    expect(empty![1]).toBeCloseTo(visibility, 5)
    expect(near![1]).toBeGreaterThan(empty![1]!)
    expect(far![1]).toBe(1)
    expect(far![2]).toBeCloseTo(visibility, 5)
    expect(above!.slice(1)).toEqual([1, 1])
    expect(board.channelChecks).toHaveLength(1)
    const [combined] = board.channelChecks
    expect(combined!.redChanges).toBe(0)
    expect(combined!.darker).toBeGreaterThan(10)
    expect(combined!.lighter).toBe(0)
    expect(board.results).toHaveLength(24)
    for (let index = 0; index < board.results.length; index += 4) {
      const [off, cached, soft, capsule] = board.results.slice(index, index + 4)
      const single = cached!.key.includes('parallel') || (api === 'webgl2' && cached!.key.startsWith('physical'))
      const counts = (value: number) => (single ? [value] : [value, value])
      expect(cached!.first, cached!.key).toEqual(counts(3))
      expect(cached!.second, cached!.key).toEqual(counts(0))
      expect(cached!.door, cached!.key).toEqual([counts(2), counts(0)])
      expect(off!.openDoor, off!.key).toBeDefined()
      expect(cached!.openDoor, cached!.key).toBe(off!.openDoor)
      expect(cached!.openDoor, cached!.key).not.toBe(cached!.presented)
      expect(cached!.textureBytes).toBeGreaterThan(off!.textureBytes)
      expect(soft!.textureBytes).toBe(off!.textureBytes)
      expect(cached!.presented, cached!.key).toBe(off!.presented)
      expect(soft!.presented, soft!.key).not.toBe(off!.presented)
      expect(capsule!.owner, capsule!.key).toBe(off!.owner)
      expect(capsule!.figurePixels, capsule!.key).toBeGreaterThan(400)
      expect(capsule!.selfShadow, capsule!.key).toBe(0)
      expect(capsule!.face, capsule!.key).toEqual(off!.face)
      expect(capsule!.cap, capsule!.key).toEqual(off!.cap)
      const lit = mean(off!.slab.slice(0, 4))
      const dark = mean(off!.slab.slice(-6))
      const contrast = lit - dark
      const width = (strip: number[]) =>
        strip.filter((value) => value > dark + 0.1 * contrast && value < lit - 0.1 * contrast).length
      expect(contrast, off!.key).toBeGreaterThan(off!.key.startsWith('painted') ? 5 : 16)
      expect(width(soft!.slab), soft!.key).toBeGreaterThan(width(off!.slab) + 1)
      expect(width(soft!.slab), soft!.key).toBeGreaterThan(width(soft!.step) + 1)
      // A second edge reverses the falloff. A visible step takes too much of it in one pixel.
      const drops = soft!.slab.slice(1).map((value, i) => (soft!.slab[i]! - value) / contrast)
      expect(Math.min(...drops), soft!.key).toBeGreaterThan(-0.06)
      expect(Math.max(...drops), soft!.key).toBeLessThan(0.25)
      expect(mean(soft!.slab.slice(-6)), soft!.key).toBeLessThanOrEqual(dark + 1)
      expect(Math.min(...capsule!.foot), capsule!.key).toBeGreaterThanOrEqual(dark - 3)
      if (off!.key.startsWith('physical-parallel')) {
        expect(lit - mean(off!.foot), off!.key).toBeGreaterThan(12)
        expect(Math.max(...off!.floor) - Math.min(...off!.floor), off!.key).toBeLessThan(10)
      }
      if (soft!.key.startsWith('painted'))
        for (const row of soft!.face) expect(Math.max(...row) - Math.min(...row), soft!.key).toBe(0)
      expect(capsule!.green, capsule!.key).toBeGreaterThan(10)
      expect(capsule!.red, capsule!.key).toBe(0)
      expect(capsule!.presented, capsule!.key).not.toBe(off!.presented)
    }
  })

function mean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
