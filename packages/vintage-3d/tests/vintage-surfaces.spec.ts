import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { writeFileSync, mkdirSync } from 'node:fs'
import { bundle } from '../../../tests/lib/bundle.ts'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import {
  buildSurfaces3D,
  buildWorld3D,
  compileSectors3D,
  bakeLight3D,
  type SectorsPlan3D,
} from '../../build-3d/src/index.ts'
import type { Render } from './browser.ts'
declare global {
  interface Window {
    renderVintage: Render
  }
}
const decode = (encoded: string) => Uint8Array.from(Buffer.from(encoded, 'base64'))
test.use({
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
test('RST-22, RST-85, RST-89 Vintage courtyard on both software backends', async ({ context }) => {
  const plan = structuredClone(example) as SectorsPlan3D
  plan.sectors[0]!.surfaces.floor.material = 'cobble'
  const result = compileSectors3D(plan)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  const { shell, owners } = buildSurfaces3D(result.value)
  const light = bakeLight3D({ shell, world: buildWorld3D(result.value) }, { samples: 16 })
  const script = await bundle(join(import.meta.dirname, 'browser.ts'))
  async function check(kind: string) {
    const page = await context.newPage()
    await page.route('http://localhost/**', (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
      if (path === '/shell.glb' || path === '/light.bin')
        return route.fulfill({ body: Buffer.from(path === '/shell.glb' ? shell : light) })
      return route.fulfill({ path: join(import.meta.dirname, '../../base-3d', path) })
    })
    await page.goto('http://localhost/')
    if (kind === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({ type: 'module', content: script })
    await page.waitForFunction(() => !!window.renderVintage)
    async function shot(mode: 'splat' | 'mesh', variant: 'normal' | 'pane' | 'night' | 'gradient' = 'normal') {
      const frame = await page.evaluate(([surface, scene]) => window.renderVintage(surface, scene), [
        mode,
        variant,
      ] as const)
      const folder = process.env.VINTAGE_SHOTS
      if (folder && variant === 'normal') {
        mkdirSync(folder, { recursive: true })
        console.log(kind, mode, JSON.stringify(frame.stats), frame.counts)
        for (const [size, image] of [
          ['640x360', frame.native],
          ['1280x720', frame.display],
        ] as const)
          writeFileSync(
            join(folder, kind + '-hall-' + mode + '-' + size + '.png'),
            Buffer.from(image.split(',')[1]!, 'base64'),
          )
      }
      expect(frame.errors).toEqual([])
      expect(frame.kind).toBe(kind)
      expect(frame.format).toEqual(['rgba8unorm', 'depth24plus', 'r16uint'])
      const sequence = ['solid', 'present']
      expect(frame.order).toEqual(
        variant === 'normal' ? [...sequence, ...sequence, ...sequence] : [...sequence, ...sequence],
      )
      if (variant === 'normal') {
        expect(frame.shifted).toBeGreaterThan(2000)
        expect(frame.exposedWindow, kind + ' glass must cover every window pixel').toBe(false)
      }
      expect([frame.width, frame.height]).toEqual([640, 360])
      expect(frame.counts[1]).toBeGreaterThan(0)
      expect(frame.counts[2]).toBeGreaterThan(frame.counts[1]!)
      expect(frame.counts.at(-1)).toBe(0)
      const owner = new Uint16Array(decode(frame.owner).buffer),
        depth = new Float32Array(decode(frame.depth).buffer),
        colour = decode(frame.colour)
      expect(owner.length).toBe(640 * 360)
      expect(depth.length).toBe(owner.length)
      expect(colour.length).toBe(owner.length * 4)
      expect(depth.every((value) => value > 0 && value <= 1)).toBe(true)
      expect(owner[115 * 640 + 45]).toBe(owners['yard-0'])
      if (variant !== 'gradient') {
        expect(owner[140 * 640 + 246]).toBe(60001)
        expect(owner[140 * 640 + 410]).toBe(60002)
      }
      if (variant === 'normal' || variant === 'night') {
        // The glass leaves its backing's owner intact. Check every sample so a
        // clipped highlight cannot hide in a panel-wide average.
        const amber = (index: number, margin: number) => {
          const start = index * 4
          return colour[start]! > colour[start + 1]! + margin && colour[start + 1]! > colour[start + 2]! + margin
        }
        expect(frame.stats[3]!.count).toBeGreaterThan(500)
        expect(frame.stats[2]!.count).toBeGreaterThan(10000)
        expect(
          owner.every((id, i) => id !== 106 || amber(i, 40)),
          kind + ' lantern',
        ).toBe(true)
        expect(
          owner.every((id, i) => id !== 105 || amber(i, 0)),
          kind + ' glazed windows',
        ).toBe(true)
      }
      for (const actor of frame.stats.slice(0, 2)) expect(actor.count).toBeGreaterThan(2000)
      return { owner, depth, colour, stats: frame.stats, beforeGlass: frame.beforeGlass }
    }
    const mesh = await shot('mesh'),
      splat = await shot('splat')
    const pane = await shot('mesh', 'pane')
    expect(pane.beforeGlass).toBe(mesh.colour[4 * (140 * 640 + 246)])
    expect(pane.depth.every((depth, index) => mesh.depth[index] === depth)).toBe(true)
    expect(pane.stats[0]!.rgb[0]).toBeLessThan(mesh.stats[0]!.rgb[0]! - 5)
    expect(pane.stats[1]).toEqual(mesh.stats[1]!)
    const night = await shot('mesh', 'night')
    expect(night.stats[3]!.rgb[0]).toBeGreaterThan(night.stats[4]!.rgb[0]! + 80)
    const filtered = await shot('mesh', 'gradient')
    const row = filtered.owner.slice(180 * 640, 181 * 640)
    const red: number[] = [],
      green: number[] = []
    row.forEach((id, x) => {
      if (id !== 107) return
      red.push(filtered.colour[4 * (180 * 640 + x)]!)
      green.push(filtered.colour[4 * (180 * 640 + x) + 1]!)
    })
    expect(red.length).toBeGreaterThan(160)
    expect(red.at(-1)! - red[0]!).toBeGreaterThan(90)
    expect(Math.min(...red)).toBeGreaterThan(20)
    expect(Math.min(...green)).toBeGreaterThan(80)
    expect(Math.max(...green) - Math.min(...green)).toBeLessThan(4)
    expect(red.slice(1).every((value, index) => Math.abs(value - red[index]!) <= 3)).toBe(true)
    await page.close()
    return [mesh, splat]
  }
  const gl = await check('webgl2'),
    gpu = await check('webgpu')
  for (const [index, first] of gl.entries()) {
    const second = gpu[index]!
    let errors = 0,
      compared = 0,
      incorrectOwners = 0
    first.owner.forEach((id, i) => {
      if ([1, -1, 640, -640].some((offset) => first.owner[i + offset] !== id)) return
      compared++
      if (second.owner[i] !== id) incorrectOwners++
      if (
        Math.abs(first.depth[i]! - second.depth[i]!) > 0.001 ||
        [0, 1, 2].some((c) => Math.abs(first.colour[i * 4 + c]! - second.colour[i * 4 + c]!) > 5)
      ) {
        errors++
      }
    })
    if (process.env.VINTAGE_SHOTS) console.log('off-edge differences', index, errors, compared)
    expect(incorrectOwners).toBe(0)
    expect(compared).toBeGreaterThan(200000)
    expect(errors).toBeLessThan(100)
  }
})
