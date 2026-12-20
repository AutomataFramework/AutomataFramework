import { bakeModel3D } from '../../../3d/src/bake.ts'
import type { replay as replayRecording } from '../fixtures/figure.ts'
import { test, expect } from '@playwright/test'
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { serve } from '../../../shell/tests/lib/test-game.ts'
import { makeAssets } from '../../make-assets.ts'

test.use({
  browserName: 'chromium',
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})

test('G3D-13 and G3D-14 keeper surfaces agree and the recording replays in Node', async ({ page }, info) => {
  const root = mkdtempSync(join(tmpdir(), 'keeper-'))
  const server = await serve(root)
  try {
    cpSync(join(import.meta.dirname, '../../public'), root, { recursive: true })
    makeAssets(root, bakeModel3D)
    const code = await bundle(join(import.meta.dirname, '../fixtures/figure.ts'), undefined, [
      {
        name: 'world-play',
        resolveId(name) {
          return name === '@automataframework/worlds/play'
            ? join(import.meta.dirname, '../../../worlds/src/play.ts')
            : null
        },
      },
    ])
    writeFileSync(join(root, 'main.js'), code)
    writeFileSync(join(root, 'replay.mjs'), code)
    writeFileSync(
      join(root, 'index.html'),
      '<meta name="viewport" content="width=device-width"><style>body{margin:0;overflow:hidden}</style><script type="module" src="main.js"></script>',
    )
    const { replay }: { replay: typeof replayRecording } = await import(join(root, 'replay.mjs'))
    await page.addInitScript(() => {
      if (location.search.includes('webgl2')) Object.defineProperty(navigator, 'gpu', { value: undefined })
    })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    async function render(backend: string, surface: string) {
      const requests: string[] = []
      const collect = (request: import('@playwright/test').Request) => requests.push(request.url())
      page.on('request', collect)
      await page.goto(server.url + (surface === 'mesh' ? '?surface=mesh&' : '?') + backend)
      expect(errors).toEqual([])
      await page.waitForFunction(() => !!window.keeperPicture)
      page.off('request', collect)
      expect(requests.some((url) => url.endsWith('/models/keeper.splat.glb'))).toBe(surface === 'splat')
      const picture = await page.evaluate(() => window.keeperPicture)
      expect(picture.backend).toBe(backend)
      expect(picture.pixels.length).toBeGreaterThan(100)
      const name = [info.project.name, backend, surface].join('-')
      const body = await page.screenshot({
        scale: 'css',
        ...(process.env.FIGURE_SHOTS ? { path: join(process.env.FIGURE_SHOTS, name + '.png') } : {}),
      })
      await info.attach(name, { body, contentType: 'image/png' })
      expect(await replay(server.url, picture.play)).toBe(picture.play.end.hash)
      return picture
    }
    async function compare(backend: string) {
      const mesh = await render(backend, 'mesh')
      const splats = await render(backend, 'splat')
      expect([splats.width, splats.height]).toEqual([mesh.width, mesh.height])
      const solid = new Set(mesh.pixels)
      const points = new Set(splats.pixels)
      function near(pixel: number, radius: number, inside: boolean) {
        for (let y = -radius; y <= radius; y++)
          for (let x = -radius; x <= radius; x++) if (solid.has(pixel + y * mesh.width + x) === inside) return true
        return false
      }
      const holes = mesh.pixels.filter((pixel) => !points.has(pixel) && !near(pixel, 1, false))
      const outside = splats.pixels.filter((pixel) => !near(pixel, 2, true))
      expect({ holes: holes.length, outside: outside.length }).toEqual({ holes: 0, outside: 0 })
    }
    await compare('webgl2')
    await compare('webgpu')
  } finally {
    await server.close()
    rmSync(root, { recursive: true, force: true })
  }
})
