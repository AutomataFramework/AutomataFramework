import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { courtyard } from './courtyard.ts'
import type { Measure } from './lighting-browser.ts'

declare global {
  interface Window {
    measure: Measure
  }
}
test.setTimeout(360000)
test.use({
  launchOptions: chromium3DLaunchOptions(),
})
test.beforeEach(({ context }) => {
  context.on('page', (page) => page.setDefaultTimeout(60000))
})
test('RST-22, RST-23, RST-24, RST-85 nearest lights, soft contacts and moving sun on both backends', async ({
  context,
}) => {
  const script = await bundle(join(import.meta.dirname, 'lighting-browser.ts'))
  async function check(kind: string) {
    const page = await context.newPage()
    await page.route('http://localhost/', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
    )
    await page.goto('http://localhost/')
    if (kind === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({ type: 'module', content: script })
    await page.waitForFunction(() => !!window.measure)
    const result = await page.evaluate(() => window.measure())
    await page.close()
    const { errors, east, west, alone, gains, pool, opened, sized, wide, restored, used, closed, changes, colour } =
      result
    expect(result.kind).toBe(kind)
    expect(errors).toEqual([])
    expect(alone).toBeGreaterThan(30)
    expect(result.overlap).toBeGreaterThan(result.single)
    expect(result.overlap).toBeLessThan(255)
    expect(gains[0]).toBe(0)
    expect(gains).toHaveLength(33)
    expect(Math.min(...gains.slice(1))).toBeGreaterThan(30)
    for (const shadow of [east, west]) {
      expect(Math.abs(shadow.centre - 40)).toBeLessThanOrEqual(2)
      expect(Math.abs(shadow.tip - 128)).toBeLessThanOrEqual(2)
      expect(shadow.opposite).toBe(0)
    }
    // The two overlapping pools saturate at 42%. Check its full quadratic profile
    // at pixel centres, allowing two code values for haze and RGB rounding.
    expect(Math.abs(pool[0]! - 66)).toBeLessThanOrEqual(1)
    for (const [index, drop] of pool.entries()) {
      const distanceSquared = ((index + 0.5) ** 2 + 0.25) / 40 ** 2
      const darkness = Math.min(0.42, 0.6 * Math.max(0, 1 - distanceSquared) ** 2)
      expect(Math.abs(drop - (pool[0]! * darkness) / 0.42)).toBeLessThanOrEqual(2)
    }
    expect(pool[20]).toBeGreaterThan(30)
    expect(pool[40]).toBe(0)
    const single = result.singlePool
    expect(single[0]).toBe(pool[0])
    expect(single[20]).toBeGreaterThan(30)
    expect(single[40]).toBe(0)
    expect(single.slice(1).every((v, i) => v <= single[i]! && single[i]! - v <= 6)).toBe(true)
    const gpu = kind === 'webgpu'
    // WebGPU allocates the light, screen and grading uniforms before the first draw.
    expect(opened).toBe(1024 ** 2 * 4 + 2 * 36 * 17 * 4 + (gpu ? (134 + 4 + 16) * 16 : 0))
    expect(sized - opened).toBe(640 * 360 * 14)
    expect(wide - sized).toBe(160 * 360 * 14)
    expect(restored).toBe(sized)
    expect(used - restored).toBe(gpu ? 2 * 24 * 16 + 4 : 20)
    expect(closed).toBe(0)
    expect(result.portrait).toEqual([360, 640, true])
    expect(changes.filter((v) => v > 0).toSorted()).toEqual(
      changes
        .filter((v) => v < 0)
        .map((v) => -v)
        .toSorted(),
    )
    return Buffer.from(colour, 'base64')
  }
  const gl = await check('webgl2')
  const gpu = await check('webgpu')
  expect(gl.length).toBe(640 * 360 * 4)
  expect(gl.every((value, index) => Math.abs(value - gpu[index]!) <= 5)).toBe(true)
})

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
const p95 = (values: number[]) => values.toSorted((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1]!
function duskLighting(frame: { width: number; height: number; colour: string; owner: string }) {
  const pixels = Buffer.from(frame.colour, 'base64')
  const owners = new Uint16Array(Uint8Array.from(Buffer.from(frame.owner, 'base64')).buffer)
  const plaster: number[] = [],
    upper: number[] = [],
    lantern: number[] = []
  let clipped = 0
  owners.forEach((owner, index) => {
    if (owner !== 100 && owner !== 106) return
    const start = index * 4
    const red = pixels[start]!
    const luma = 0.2126 * red + 0.7152 * pixels[start + 1]! + 0.0722 * pixels[start + 2]!
    if (owner === 106) lantern.push(luma)
    else {
      plaster.push(luma)
      if (index < (frame.width * frame.height) / 4) upper.push(luma)
      if (red === 255) clipped++
    }
  })
  expect(upper.length).toBeGreaterThan(1000)
  expect(lantern.length).toBeGreaterThan(500)
  return { plaster: mean(plaster), upper: p95(upper), lantern: mean(lantern), clipped: clipped / plaster.length }
}

test('Vintage courtyard lanterns light both figures and the shop on both backends', async ({ context }) => {
  const { open } = await courtyard(context)
  async function check(kind: string) {
    const page = await open(kind)
    async function capture(variant: 'day' | 'dusk' | 'unlit', mode: 'mesh' | 'splat' = 'mesh') {
      const frame = await page.evaluate(([surface, scene]) => window.renderVintage(surface, scene), [
        mode,
        variant,
      ] as const)
      expect(frame.kind).toBe(kind)
      expect(frame.errors).toEqual([])
      expect(frame.counts.at(-1)).toBe(0)
      const folder = process.env.VINTAGE_SHOTS
      if (folder && mode === 'mesh' && variant !== 'unlit') {
        mkdirSync(folder, { recursive: true })
        const label = variant === 'day' ? 'day-sun-shadow' : 'dusk-lantern-lights'
        for (const [size, image] of [
          ['640x360', frame.native],
          ['1280x720', frame.display],
        ] as const)
          writeFileSync(
            join(folder, kind + '-' + label + '-' + size + '.png'),
            Buffer.from(image.split(',')[1]!, 'base64'),
          )
      }
      if (folder) console.log(kind, variant, mode, frame.castPixels, frame.contactPixels, JSON.stringify(frame.stats))
      return frame
    }
    for (const day of [await capture('day'), await capture('day', 'splat')]) {
      expect(day.castPixels).toBeGreaterThan(300)
      expect(day.contactPixels).toBeGreaterThan(300)
    }
    const dusk = await capture('dusk')
    const unlit = await capture('unlit')
    const splat = await capture('dusk', 'splat')
    const plain = await capture('unlit', 'splat')
    await page.close()
    for (const [lit, base] of [
      [dusk, unlit],
      [splat, plain],
    ] as const) {
      const light = duskLighting(lit)
      if (process.env.VINTAGE_SHOTS) console.log(kind, light)
      expect(light.plaster).toBeLessThan(light.lantern)
      expect(light.upper).toBeLessThan(light.lantern)
      expect(light.clipped).toBeLessThan(0.05)
      for (const i of [0, 1, 4]) expect(lit.stats[i]!.rgb[0]!).toBeGreaterThan(base.stats[i]!.rgb[0]!)
    }
    return dusk
  }
  const first = await check('webgl2')
  const second = await check('webgpu')
  const gl = Buffer.from(first.colour, 'base64'),
    gpu = Buffer.from(second.colour, 'base64')
  const labels = new Uint16Array(Uint8Array.from(Buffer.from(first.owner, 'base64')).buffer)
  let differences = 0,
    compared = 0
  labels.forEach((id, i) => {
    if ([1, -1, 640, -640].some((offset) => labels[i + offset] !== id)) return
    compared++
    if ([0, 1, 2].some((c) => Math.abs(gl[i * 4 + c]! - gpu[i * 4 + c]!) > 5)) differences++
  })
  expect(compared).toBeGreaterThan(200000)
  expect(differences).toBeLessThan(100)
})
