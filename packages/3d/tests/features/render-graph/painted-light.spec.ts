import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions } from '../../../../core/tests/lib/render-page.ts'
import { crate, glb } from '../../lib/glb.ts'
import type * as Checks from './painted-light.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

function tile() {
  const { source, binary } = crate()
  source.materials[0] = { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1] } }
  const colours = Buffer.from(Array.from({ length: 8 }, () => [32, 128, 240, 255]).flat())
  const bufferView = source.bufferViews.push({ buffer: 0, byteOffset: binary.length, byteLength: colours.length }) - 1
  source.buffers[0]!.byteLength += colours.length
  source.meshes[0]!.primitives[0]!.attributes.COLOR_0 =
    source.accessors.push({
      type: 'VEC4',
      componentType: 5121,
      normalized: true,
      count: 8,
      bufferView,
    }) - 1
  return [...glb({ source, binary: Buffer.concat([binary, colours]) })]
}

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' Vintage paints built and imported vertices and keeps live resources flat', async ({ page }) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, new URL('./painted-light.ts', import.meta.url))
    const result = await page.evaluate(
      ({ api: backend, model }) => (globalThis as unknown as { checks: typeof Checks }).checks.painted(backend, model),
      { api, model: tile() },
    )
    if (process.env.RECORD_VERTEX_LIGHT) console.log(JSON.stringify(result))
    for (let channel = 0; channel < 3; channel++) {
      const vertex = result.lamps[channel]!
      expect(vertex).toBeGreaterThan(0)
      expect(vertex).toBeLessThan(255)
      expect(Math.abs(vertex - result.lamps[channel + 4]!)).toBeLessThanOrEqual(1)
    }
    expect(errors.slice(0, 3)).toEqual([])
    expect(result.api).toBe(api)
    expect(result.after).toEqual(result.before)
    const { pictures } = result
    expect(pictures.plain!.omitted).toBe(true)
    expect(pictures.plain!.samples[3]).toEqual(pictures.plain!.samples[1])
    for (const name of ['modern', 'off', 'litLamps', 'lamps', 'painted', 'both'])
      expect(pictures[name]!.omitted).toBe(false)
    for (const name of ['modern', 'off', 'litLamps', 'painted', 'both']) {
      const [, base, , light] = pictures[name]!.samples
      expect(light![0]!).toBeLessThan(base![0]!)
      expect(light![2]!).toBeGreaterThan(base![2]!)
    }
    for (const name of ['modern', 'painted']) {
      const [, base, tint] = pictures[name]!.samples
      expect(tint![0]!).toBeLessThan(base![0]!)
    }
    const off = pictures.off!.samples,
      painted = pictures.painted!.samples
    expect(painted[0]![0]!).toBeLessThan(off[0]![0]!)
    expect(painted[3]![2]!).toBeGreaterThan(painted[1]![2]!)
    expect(pictures.lamps!.samples[0]).not.toEqual(off[0])
    const both = pictures.both!.samples
    expect(both[0]![0]!).toBeLessThan(painted[0]![0]!)
    const lampGain = off[0]![0]! - pictures.lamps!.samples[0]![0]!
    expect(lampGain).toBeGreaterThan(3)
    expect(painted[0]![0]! - both[0]![0]!).toBeGreaterThanOrEqual(1)
    for (const samples of [painted, both]) {
      const [, base, tint, light, crease, grey, neutral, warm] = samples
      // A mid-grey surface multiplies linear base light, with a small lift from distance fog.
      for (const [index, byte] of [16, 32, 128, 192].entries()) {
        const paint = byte / 128
        const expected = 128 * (0.16 * Math.min(paint, 1) + Math.max(paint - 1, 0))
        expect(Math.abs(samples[4 + index]![0]! - expected)).toBeLessThanOrEqual(6)
      }
      expect(crease![0]!).toBeLessThan(grey![0]!)
      expect(grey![0]!).toBeLessThan(neutral![0]!)
      expect(warm![0]!).toBeGreaterThan(neutral![0]!)
      expect(warm![1]!).toBeGreaterThan(warm![2]!)
      expect(Math.abs(light![1]! - 128 * 0.16)).toBeLessThanOrEqual(6)
      expect(light![0]!).toBeLessThan(base![0]!)
      expect(light![2]!).toBeGreaterThan(tint![2]!)
    }
  })
