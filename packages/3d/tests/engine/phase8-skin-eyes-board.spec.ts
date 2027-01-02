import type { Surface } from '../../src/stage/stage.ts'
import { serve } from '../../../shell/tests/lib/test-game.ts'
import { buildModern } from '../../../../scripts/preview.ts'
import { prepare } from '../../../../scripts/characterization/unify.ts'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './phase8-skin-eyes-board.ts'

test.use({
  viewport: { width: 640, height: 360 },
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test.setTimeout(240000)
for (const api of ['webgpu', 'webgl2'] as const)
  for (const preset of ['skin', 'eyes'] as const)
    test(
      api + ' lights ' + preset + ' on mesh and Gaussian splat figures only under physical lighting',
      async ({ page }, info) => {
        const errors = await openRenderPage(page, new URL('./phase8-skin-eyes-board.ts', import.meta.url))
        const board = await page.evaluate(
          ({ backend, id }) => (globalThis as unknown as { checks: typeof Checks }).checks.board(backend, id),
          { backend: api, id: preset },
        )
        const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
        mkdirSync(directory, { recursive: true })
        expect(errors).toEqual([])
        expect(board.api).toBe(api)
        expect(board.released).toEqual({ buffers: 0, textures: 0 })
        for (const { name, png, presented, mesh, splat, omitted } of board.results) {
          const path = join(directory, [api, preset, name].join('-'))
          writeFileSync(path + '.png', Buffer.from(png, 'base64'))
          writeFileSync(
            path + '.json',
            JSON.stringify({ renderer: api, width: board.width, height: board.height, presented }),
          )
          if (name === 'physical') {
            expect(mesh).toBeGreaterThan(30)
            expect(splat).toBeGreaterThan(30)
            expect(omitted).not.toContain(board.lobe)
          } else {
            expect(omitted).toContain(board.lobe)
            expect([mesh, splat]).toEqual([0, 0])
          }
        }
      },
    )

test.describe('Station 8', () => {
  let server: Awaited<ReturnType<typeof serve>>
  test.beforeAll(async () => {
    const folder = test.info().outputPath('gallery')
    const { AUTOMATA_CHARACTERIZE, AUTOMATA_UNIFY } = process.env
    try {
      process.env.AUTOMATA_CHARACTERIZE = process.env.AUTOMATA_UNIFY = '1'
      await buildModern(folder)
    } finally {
      for (const [name, value] of Object.entries({ AUTOMATA_CHARACTERIZE, AUTOMATA_UNIFY })) {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    }
    server = await serve(folder)
  })
  test.afterAll(async () => {
    await server?.close()
  })
  for (const api of ['webgpu', 'webgl2'] as const)
    test(api + ' opens the world station and breaks the gate', async ({ page }, info) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      await page.route('**/favicon.ico', (route) => route.fulfill({ status: 204 }))
      await prepare(page, api)
      await page.goto(server.url + '?station=world&look=modern')
      await expect
        .poll(() => page.evaluate(() => !!window.corpus).then((ready) => ready || !!errors.length), { timeout: 90000 })
        .toBe(true)
      expect(errors).toEqual([])
      const result = await page.evaluate(async () => {
        const { stage, game, newState, step } = window.corpus
        const surface = stage as typeof stage & Surface
        stage.fit(640, 360)
        stage.looks!.setQuality('high')
        let state = newState(game, { players: 1, seed: 8 })
        async function frame(action: string) {
          state = step(game, state, [{ sticks: {}, down: action ? [action] : [] }])
          stage.draw(game, state)
          const canvas = document.createElement('canvas')
          canvas.width = stage.canvas.width
          canvas.height = stage.canvas.height
          const ctx = canvas.getContext('2d')!
          ctx.drawImage(stage.canvas, 0, 0)
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
          const presented = new Uint8Array(await crypto.subtle.digest('SHA-256', pixels)).toHex()
          const { owner } = await surface.readTargets3D()
          return {
            png: canvas.toDataURL().split(',')[1]!,
            presented,
            width: canvas.width,
            height: canvas.height,
            owners: [...new Set(owner)],
            volumes: surface.trace3D().find((row) => row.node === 'late-cards')?.passes,
            particles: surface.trace3D().some((row) => row.node === 'particles' && !row.skipped),
            state: structuredClone(state.game),
          }
        }
        for (let tick = 0; tick < 16; tick++) state = step(game, state, [{ sticks: {}, down: [] }])
        const mesh = await frame('')
        const splat = await frame('splat')
        const impact = await frame('walk')
        for (let tick = 0; tick < 24; tick++) state = step(game, state, [{ sticks: {}, down: [] }])
        const broken = await frame('')
        const renderer = surface.rendererName3D()
        surface.release()
        return { mesh, splat, impact, broken, renderer, released: surface.views.owner.bytes() }
      })
      expect(errors).toEqual([])
      expect(result.renderer).toBe(api)
      expect(result.released).toEqual({ buffers: 0, textures: 0 })
      const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
      mkdirSync(directory, { recursive: true })
      for (const mode of ['mesh', 'splat', 'broken'] as const) {
        const { width, height, png, presented, owners, state } = result[mode]
        const path = join(directory, api + '-world-' + mode)
        writeFileSync(path + '.png', Buffer.from(png, 'base64'))
        writeFileSync(path + '.json', JSON.stringify({ renderer: api, width, height, presented }))
        expect(state).toMatchObject({ station: 'world', splat: mode !== 'mesh', world: { broken: mode === 'broken' } })
        expect(owners).toContain(60001)
        expect(owners).toContain(60002)
        if (mode === 'broken') expect(owners).not.toContain(60003)
        else expect(owners).toContain(60003)
      }
      expect(result.splat.volumes).toBe(1)
      expect(result.broken.volumes).toBe(2)
      expect(result.broken.particles).toBe(api === 'webgpu')
      expect(result.impact.owners.filter((owner) => owner >= 65525)).toHaveLength(11)
      expect(result.mesh.presented).not.toBe(result.splat.presented)
      expect(result.splat.presented).not.toBe(result.broken.presented)
    })
})
