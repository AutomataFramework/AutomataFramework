import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test, expect } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import { serve } from '../../../shell/tests/lib/test-game.ts'
import { buildModern } from '../../../../scripts/preview.ts'
import { prepare } from '../../../../scripts/characterization/unify.ts'
import { play, lateCardPasses, type Run } from '../../../../scripts/characterization/driver.ts'
import type { Surface } from '../../src/stage/stage.ts'
import type * as Checks from './light-shafts-board.ts'

test.use({
  viewport: { width: 640, height: 360 },
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test.describe.configure({ timeout: 300000 })
const fixture = new URL('./light-shafts-board.ts', import.meta.url)
function save(directory: string, name: string, png: string, data: unknown) {
  mkdirSync(directory, { recursive: true })
  writeFileSync(join(directory, name + '.png'), Buffer.from(png, 'base64'))
  writeFileSync(join(directory, name + '.json'), JSON.stringify(data, null, 2) + '\n')
}

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' marches toward the sun only outside froxel fog', async ({ page }, info) => {
    const errors = await openRenderPage(page, fixture)
    const board = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    for (const { png, ...row } of board.rows) save(directory, [api, row.lighting, row.mode].join('-'), png, row)
    expect(errors).toEqual([])
    expect(board.api).toBe(api)
    expect(board.problems).toEqual([])
    expect(board.released).toEqual({ buffers: 0, textures: 0 })
    for (const lighting of ['physical', 'retro']) {
      const [base, on, off, fog] = board.rows.filter((row) => row.lighting === lighting)
      expect(base!.trace).toEqual([])
      expect(off!.passes).toEqual(base!.passes)
      expect(off!.presented).toBe(base!.presented)
      expect(on!.trace).toEqual([{ passes: 1, skipped: false }])
      expect(on!.passes.length).toBe(base!.passes.length + 1)
      expect(on!.mean).toBeGreaterThan(base!.mean)
      expect(fog!.trace).toEqual([{ passes: 0, skipped: true, reason: 'froxel' }])
    }
  })

test.describe('Station 6', () => {
  let folder: string
  let server: Awaited<ReturnType<typeof serve>>
  test.beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), 'lighting-'))
    const previous = process.env.AUTOMATA_CHARACTERIZE
    try {
      process.env.AUTOMATA_CHARACTERIZE = '1'
      await buildModern(folder)
    } finally {
      if (previous === undefined) delete process.env.AUTOMATA_CHARACTERIZE
      else process.env.AUTOMATA_CHARACTERIZE = previous
    }
    server = await serve(folder)
  })
  test.afterAll(async () => {
    await server?.close()
    if (folder) rmSync(folder, { recursive: true, force: true })
  })
  test('switches shaft steps live after WebGPU recovery', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await prepare(page, 'webgpu')
    await page.goto(server.url + '?look=modern&station=lighting')
    await page.waitForFunction(() => !!window.corpus, undefined, { timeout: 120000 })
    const { rows: tiers, bytes } = await page.evaluate(async () => {
      const { game, first, newState } = window.corpus
      const stage = window.corpus.stage as typeof window.corpus.stage & Surface
      const start = () => newState(game, { players: 1, seed: 20261222, ...(first && { episode: first }) })
      stage.looks!.setQuality('high')
      const low = window.corpus.step(game, start(), [{ down: ['tier'], sticks: {} }])
      stage.draw(game, low)
      await window.corpus.restoreRenderer()
      stage.looks!.setQuality('high')
      const state = start()
      const { owner } = stage.views
      type Draw = {
        material: { name: string }
        getNodeBuilderState(): { fragmentShader: string }
      }
      const { _objects } = owner.renderer as unknown as { _objects: { _renderObjects: Set<Draw> } }
      stage.fit(640, 360)
      const rows = []
      for (const tier of ['low', 'medium', 'high', 'ultra', 'low'] as const) {
        stage.looks!.setQuality(tier)
        stage.draw(game, state)
        const shafts = stage.trace3D().find((row) => row.node === 'light-shafts')
        // Mirrors use lower tiers, so the main view has the largest march.
        const steps = [..._objects['_renderObjects']]
          .filter((draw) => draw.material.name === 'shafts')
          .map((draw) => Number(draw.getNodeBuilderState().fragmentShader.match(/i < (\d+);/)?.[1]))
        rows.push([window.activeQuality!(), shafts?.passes ?? 0, Math.max(0, ...steps)])
      }
      stage.release()
      return { rows, bytes: owner.bytes() }
    })
    expect(errors).toEqual([])
    expect(tiers).toEqual([
      ['low', 0, 0],
      ['medium', 1, 16],
      ['high', 1, 16],
      ['ultra', 1, 32],
      ['low', 0, 0],
    ])
    expect(bytes).toEqual({ buffers: 0, textures: 0 })
  })
  for (const api of ['webgpu', 'webgl2'] as const)
    test(api + ' lights the hall and releases both cameras', async ({ page }, info) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      await prepare(page, api)
      await page.goto(server.url + '?look=modern&station=lighting')
      await page
        .waitForFunction(() => !!window.corpus, undefined, { timeout: 120000 })
        .catch((error) => {
          throw Error(errors.join('\n') || String(error))
        })
      const name = api + '-station-6'
      const result = await page.evaluate(play, {
        name,
        timing: false,
        quality: 3,
        look: 'modern',
        picture: true,
        gallery: { settle: 2 },
        cardPasses: lateCardPasses.get(api + '/modern/high'),
      } satisfies Run)
      if (!('png' in result) || !result.png) throw Error('Missing Station 6 capture')
      const { frame, png } = result
      const { trace, bytes } = await page.evaluate(() => {
        const stage = window.corpus.stage as typeof window.corpus.stage & Surface
        const nodes = stage.trace3D().map(({ node, passes, skipped }) => ({ node, passes, skipped }))
        stage.release()
        return { trace: nodes, bytes: stage.views.owner.bytes() }
      })
      const { renderer, width, height, presented } = frame!
      save(process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board'), name, png!.split(',')[1]!, {
        renderer,
        width,
        height,
        presented,
        trace,
      })
      expect(errors).toEqual([])
      expect(renderer).toBe(api)
      expect(bytes).toEqual({ buffers: 0, textures: 0 })
      expect(trace).toContainEqual({ node: 'light-shafts', passes: 1, skipped: false })
      expect(trace.some((row) => row.node.startsWith('mirror/') && !row.skipped)).toBe(true)
      if (api === 'webgpu') expect(trace.some((row) => row.node === 'temporal-aa' && !row.skipped)).toBe(true)
    })
})
