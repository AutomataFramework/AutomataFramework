import type { Surface } from '../../src/stage/stage.ts'
import { expect, test } from '@playwright/test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from '../../../shell/tests/lib/test-game.ts'
import { buildLooks, buildModern, buildSectors } from '../../../../scripts/preview.ts'
import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import { capture, prepare } from '../../../../scripts/characterization/unify.ts'

test.use({
  viewport: { width: 640, height: 360 },
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) =>
    use(browserName === 'chromium' ? chromium3DLaunchOptions(process.platform, '') : {}),
})
test.setTimeout(180000)

function checkMacBaseline(name: string, presented: string) {
  const directory = process.env.AUTOMATA_MAC_BASELINE_DIR ?? 'test-results/mac-baseline/dual-look'
  const path = join(directory, name.replaceAll('/', '-') + '.sha256')
  if (process.env.AUTOMATA_RECORD_MAC_BASELINE === '1') {
    mkdirSync(directory, { recursive: true })
    writeFileSync(path, presented + '\n')
  } else if (existsSync(path)) {
    expect(presented, path).toBe(readFileSync(path, 'utf8').trim())
  }
}

const scenes = [
  ['courtyard', 'looks', buildLooks],
  ['material gallery', 'modern', buildModern],
  ['hall interior', 'sectors', buildSectors],
] as const

for (const [scene, game, build] of scenes) {
  test.describe(scene, () => {
    let folder: string
    let server: Awaited<ReturnType<typeof serve>>
    test.beforeAll(async () => {
      folder = mkdtempSync(join(tmpdir(), 'dual-look-'))
      const { AUTOMATA_CHARACTERIZE, AUTOMATA_UNIFY } = process.env
      try {
        process.env.AUTOMATA_CHARACTERIZE = process.env.AUTOMATA_UNIFY = '1'
        await build(folder)
      } finally {
        for (const [name, value] of Object.entries({ AUTOMATA_CHARACTERIZE, AUTOMATA_UNIFY })) {
          if (value === undefined) delete process.env[name]
          else process.env[name] = value
        }
      }
      // The examples have no icon. Give Chromium one so its automatic /favicon.ico request cannot 404.
      const index = join(folder, 'index.html')
      writeFileSync(index, readFileSync(index, 'utf8').replace('<head>', '<head><link rel="icon" href="data:,">'))
      server = await serve(folder)
    })
    test.afterAll(async () => {
      await server?.close()
      if (folder) rmSync(folder, { recursive: true, force: true })
    })

    for (const backend of ['webgpu', 'webgl2'])
      for (const look of ['vintage', 'modern'] as const)
        test(backend + ' repeats the ' + look + ' Medium frame', async ({ page, browserName }) => {
          const errors: string[] = []
          page.on('console', (message) => {
            if (message.type() === 'error') errors.push(message.location().url + ' ' + message.text())
          })
          page.on('pageerror', (error) => errors.push(error.message))
          await prepare(page, backend)
          const read = () => capture(page, server.url, backend, { game, look, tiers: ['medium'] })
          const first = await read()
          expect(first[0]!.frame).toMatchObject({ renderer: backend, width: 640, height: 360 })
          expect(await read()).toEqual(first)
          const released = await page.evaluate(() => {
            const stage = window.corpus.stage as typeof window.corpus.stage & Surface
            stage.release()
            return stage.views.owner.bytes()
          })
          expect(released).toEqual({ buffers: 0, textures: 0 })
          expect(errors).toEqual([])
          if (process.platform === 'darwin' && browserName === 'webkit') {
            const { name, frame } = first[0]!
            checkMacBaseline(name, frame.presented)
          }
        })
  })
}
