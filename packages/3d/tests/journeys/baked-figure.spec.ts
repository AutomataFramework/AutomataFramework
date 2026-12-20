import { test, expect } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { bake, bytes as source, options } from '../features/bake/fixture.ts'
import { glb } from '../lib/glb.ts'
declare global {
  interface Window {
    extensionsUsed: string[]
    renderWave(ticks: number, distance: number): Promise<{ backend: string; mask: string }>
  }
}
test.use({
  browserName: 'chromium',
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
const heightOf = (mask: Uint16Array) => Math.floor(mask.lastIndexOf(82) / 320) - Math.floor(mask.indexOf(82) / 320) + 1
function near(mask: Uint16Array, index: number, radius: number, value: number) {
  for (let y = -radius; y <= radius; y++)
    for (let x = -radius; x <= radius; x++) if (mask[index + y * 320 + x] === value) return true
  return false
}
test('BAKE-17 baked Wave covers the mesh on WebGL2 and WebGPU', async ({ page }, info) => {
  const folder = mkdtempSync(join(tmpdir(), 'baked-'))
  try {
    await bundle(join(import.meta.dirname, '../features/figures/wave.ts'), folder)
    writeFileSync(join(folder, 'index.html'), '<!doctype html><body><script type="module" src="./main.js"></script>')
    writeFileSync(join(folder, 'bendy.glb'), source)
    writeFileSync(join(folder, 'bendy.splat.glb'), bake({ ...options, count: 20000 }))
    writeFileSync(join(folder, 'crate.glb'), glb())
    for (const surface of ['mesh', 'splat'])
      writeFileSync(
        join(folder, surface + '.json'),
        JSON.stringify({ format: 1, id: 'hero', kind: 'figure3D', model: 'body', surface }),
      )
    await page.route('http://localhost/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(1) || 'index.html') }),
    )
    await page.addInitScript(() => {
      if (location.search.includes('webgl2')) Object.defineProperty(navigator, 'gpu', { value: undefined })
      window.extensionsUsed = []
      const prototype = WebGL2RenderingContext.prototype
      prototype.getExtension = new Proxy(prototype.getExtension, {
        apply(target, receiver, args) {
          window.extensionsUsed.push(args[0])
          return Reflect.apply(target, receiver, args)
        },
      })
    })
    const distances = new Map<number, number>()
    async function render(backend: string, surface: string) {
      await page.goto('http://localhost/?test&' + backend + '&surface=' + surface)
      await page.waitForFunction(() => !!window.renderWave)
      const frames: Uint16Array[] = []
      for (const ticks of [0, 15, 30, 45]) {
        let distance = distances.get(ticks) ?? 4.09
        async function draw() {
          const result = await page.evaluate(([tick, z]) => window.renderWave(tick, z), [ticks, distance] as const)
          expect(result.backend).toBe(backend)
          const bytes = Buffer.from(result.mask, 'base64')
          return new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2)
        }
        // Frame the animated mesh once, then use the same camera for both surfaces and backends.
        // oxlint-disable-next-line no-await-in-loop
        let mask = await draw()
        if (!distances.has(ticks)) {
          for (let step = 0; step < 6 && heightOf(mask) !== 88; step++) {
            distance *= heightOf(mask) / 88
            // oxlint-disable-next-line no-await-in-loop
            mask = await draw()
          }
          distances.set(ticks, distance)
        }
        expect(mask.length).toBe(320 * 180)
        expect(mask.includes(82)).toBe(true)
        frames.push(mask)
        if (process.env.FIGURE_SHOTS)
          // oxlint-disable-next-line no-await-in-loop
          await page.locator('canvas').screenshot({
            path: join(process.env.FIGURE_SHOTS, [info.project.name, backend, surface, ticks].join('-') + '.png'),
          })
      }
      expect(await page.evaluate(() => window.extensionsUsed)).toEqual([])
      return frames
    }
    async function compare(backend: string) {
      const mesh = await render(backend, 'mesh')
      const baked = await render(backend, 'splat')
      for (const [frame, mask] of mesh.entries()) {
        const points = baked[frame]!
        const height = heightOf(mask)
        const holes = mask.filter((owner, i) => owner === 82 && !near(mask, i, 1, 0) && points[i] !== 82).length
        const outside = points.filter((owner, i) => owner === 82 && !near(mask, i, 2, 82)).length
        expect({ height, holes, outside }, backend + ' frame ' + frame).toEqual({ height: 88, holes: 0, outside: 0 })
      }
      return baked
    }
    const gl = await compare('webgl2')
    const gpu = await compare('webgpu')
    for (const [frame, mask] of gl.entries())
      expect(
        mask.some(
          (owner, i) =>
            owner !== gpu[frame]![i] && (!near(mask, i, 1, owner ? 0 : 82) || !near(gpu[frame]!, i, 1, owner)),
        ),
      ).toBe(false)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
