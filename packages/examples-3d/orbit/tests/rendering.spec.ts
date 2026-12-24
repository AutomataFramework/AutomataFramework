import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { join } from 'node:path'
import type { Stage3D, Targets3D } from '@automataframework/3d'
import { buildOrbit, buildLooks, buildSectors } from '../../../../scripts/preview.ts'
import { options } from '../../camera/browser.ts'
import { paceFrames } from '../../camera/pace.ts'
import { start } from '../../camera/start.ts'

type Browser = typeof globalThis & {
  __automata3D: {
    read(when?: () => boolean): Promise<Targets3D>
    camera: { yaw: number; fades: Record<string, number> }
    stage: Stage3D
  }
}
test.use({ ...options, viewport: { width: 640, height: 480 }, deviceScaleFactor: 1, isMobile: false })
const builds = { orbit: buildOrbit, looks: buildLooks, sectors: buildSectors }
async function open(page: Page, info: TestInfo, name: keyof typeof builds, look: string, backend: string) {
  test.setTimeout(look === 'vintage' ? 360000 : 240000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const folder = info.outputPath(name)
  await builds[name](folder)
  await paceFrames(page)
  await page.route('http://localhost/' + name + '/**', (route) =>
    route.fulfill({
      path: join(folder, new URL(route.request().url()).pathname.slice(name.length + 2) || 'index.html'),
    }),
  )
  if (backend === 'webgl2')
    await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await page.goto('http://localhost/' + name + '/?look=' + look)
  await start(page)
  await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
  expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.rendererName3D())).toBe(backend)
  if (name === 'orbit')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].camera.fades['gallery-0'] === 0)
  return errors
}
for (const backend of ['webgl2', 'webgpu']) {
  for (const look of ['vintage', 'modern']) {
    test(look + ' keeps the player visible through the full orbit on ' + backend, async ({ page }, info) => {
      const errors = await open(page, info, 'orbit', look, backend)
      const samples = await page.evaluate(async () => {
        const { camera, read } = (globalThis as Browser)['__automata3D']
        const { __automata: api } = window
        const results = []
        for (const angle of [...Array.from({ length: 24 }, (_, i) => 15 * i), 181.5, 181.75, 182]) {
          camera.yaw = angle
          const turned = api.state().tick
          // Wait for the camera update and for all sightline fades to settle. The camera holds a fade for six ticks
          // after its wall clears. Count ticks, not draws: a slow frame steps several at once.
          // oxlint-disable-next-line no-await-in-loop
          const { owner } = await read(
            () =>
              api.state().tick > turned + 6 && Object.values(camera.fades).every((value) => value === 0 || value === 1),
          )
          const count = (low: number, high = low) => owner.filter((id) => id >= low && id <= high).length / owner.length
          results.push({ angle, player: count(60001), canopy: count(3000, 3002), gallery: count(7) + count(9) })
        }
        return results
      })
      expect(samples[0]!.gallery).toBe(0)
      for (const { angle, player, canopy } of samples) {
        expect(player, angle + ' degrees').toBeGreaterThan(0.002)
        expect(canopy, angle + ' degrees').toBeLessThan(0.5)
      }
      expect(errors).toEqual([])
    })
  }
  for (const name of ['orbit', 'looks', 'sectors'] as const) {
    test('Plain draws the built ' + name + ' on ' + backend, async ({ page }, info) => {
      const errors = await open(page, info, name, 'plain', backend)
      const pixels = await page.evaluate(async () => {
        const { owner, colour } = await (globalThis as Browser)['__automata3D'].read()
        let lit = 0
        const tones = new Set<number>()
        owner.forEach((id, index) => {
          if (id > 0 && id < 1000 && colour[4 * index]! > 30 && colour[4 * index + 3] === 255) {
            lit++
            tones.add(colour[4 * index]!)
          }
        })
        return { lit: lit / owner.length, tones: tones.size }
      })
      expect(pixels.lit).toBeGreaterThan(0.1)
      expect(pixels.tones).toBeGreaterThan(1)
      if (name === 'orbit') {
        const bytes = await page.evaluate(async () => {
          const { stage, read } = (globalThis as Browser)['__automata3D']
          async function cycle() {
            for (const look of ['modern', 'vintage', 'plain']) {
              stage.look(look)
              // oxlint-disable-next-line no-await-in-loop
              await read()
            }
            return stage.gpuBytes3D()
          }
          return [await cycle(), await cycle()]
        })
        expect(bytes[1]).toEqual(bytes[0])
      }
      expect(errors).toEqual([])
    })
  }
}
