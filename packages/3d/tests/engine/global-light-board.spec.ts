import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './global-light-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' bounds probe leaks and resolves screen light in both projections', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, new URL('./global-light-board.ts', import.meta.url))
    const result = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const { lighting, mode, lens, png } of result.frames)
      writeFileSync(
        join(directory, [api, 'global-light', lighting, lens, mode].join('-') + '.png'),
        Buffer.from(png, 'base64'),
      )
    writeFileSync(
      join(directory, api + '.json'),
      JSON.stringify({
        ...result,
        errors,
        frames: result.frames.map(({ png, ...other }) => ({ ...other, length: png.length })),
      }),
    )
    expect(result.api).toBe(api)
    expect(errors).toEqual([])
    expect(result.problems).toEqual([])
    const [front, behind, closed, coincident] = result.samples
    expect(front).toBeGreaterThan(180)
    expect(behind).toBe(0)
    expect(closed).toBe(0)
    expect(coincident).toBe(front)
    expect(result.bytes).toMatchObject({ buffers: 0, textures: 0 })
    expect(result.temporal).toHaveLength(2)
    for (const trace of result.temporal) {
      for (const prefix of ['', 'monitor/']) {
        const bounce = prefix + 'global-light'
        expect(trace.filter((name) => name === bounce)).toHaveLength(result.screenSupported ? 1 : 0)
        if (result.screenSupported) expect(trace.indexOf(prefix + 'temporal-aa')).toBeGreaterThan(trace.indexOf(bounce))
        expect(trace).toContain(prefix + 'forward')
      }
    }
    for (const lighting of ['physical', 'retro', 'painted'])
      for (const lens of ['perspective', 'orthographic']) {
        const [initial, empty, baked, probes, screen] = result.frames.filter(
          (f) => f.lighting === lighting && f.lens === lens,
        )
        const label = lighting + ' ' + lens
        expect(initial!.png === baked!.png, label).toBe(true)
        expect(initial!.trace).toEqual(baked!.trace)
        expect(probes!.trace.some((row) => row.node === 'global-light')).toBe(false)
        const gain = probes!.lit[0]! - empty!.lit[0]!
        expect(gain, label).toBeGreaterThan(5)
        expect(Math.abs(probes!.dark[0]! - empty!.dark[0]!), label).toBeLessThan(gain * 0.005)
        if (lens === 'perspective') {
          const [mapped, pivot] = result.mapped.filter((f) => f.lighting === lighting)
          expect(mapped!.dark, label).not.toEqual(baked!.dark)
          expect(pivot!.lit, label).toEqual(probes!.lit)
          expect(pivot!.dark, label).toEqual(probes!.dark)
        }
        expect(screen!.trace.filter((row) => row.node === 'global-light')).toHaveLength(result.screenSupported ? 1 : 0)
        expect(screen!.background).toHaveLength(256)
        expect(screen!.background, label).toEqual(baked!.background)
        if (!result.screenSupported) expect(screen!.png === probes!.png, label).toBe(true)
        else {
          const floor = screen!.floor.colour.map((value, i) => value - baked!.floor.colour[i]!)
          expect(floor[0]!, label).toBeGreaterThan(0)
          expect(Math.max(floor[1]!, floor[2]!), label).toBeLessThan(floor[0]! * 0.25)
          if (lighting === 'retro') expect(screen!.floor.clipped, label).toBeLessThan(0.005)
          const lower = screen!.lowerWall.map((value, i) => value - baked!.lowerWall[i]!)
          expect(lower[0]! - Math.max(lower[1]!, lower[2]!), label).toBeGreaterThan(3)
          expect(screen!.upperWall, label).toEqual(baked!.upperWall)
          const bleed = screen!.edge.map((value, i) => value - baked!.edge[i]!)
          expect(bleed[0]!, label).toBeGreaterThan(1)
          expect(bleed[0]!, label).toBeGreaterThan(bleed[2]!)
        }
      }
  })
