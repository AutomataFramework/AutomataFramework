import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readLightField3D } from '@automataframework/3d/scene'
import { readRgba3D } from '@automataframework/3d/bake'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import {
  bakeLight3D,
  buildSurfaces3D,
  buildWorld3D,
  compileSectors3D,
  coarseBakeProfile3D,
  type SectorsPlan3D,
} from '../src/index.ts'
import { settings, traceProbe } from '../src/features/light-trace/trace.ts'

test('RST-87 regional RGBM charts have disjoint two-texel gutters and identical bytes in both runtimes', () => {
  const plan = compileSectors3D(example as SectorsPlan3D)
  if (!plan.ok) throw Error()
  const { shell, atlases } = buildSurfaces3D(plan.value, ['north'])
  const input = { world: buildWorld3D(plan.value), shell }
  const bytes = bakeLight3D(input, coarseBakeProfile3D)
  const field = readLightField3D(bytes)
  expect(field.lightmaps).toEqual(readLightField3D(bakeLight3D(input, coarseBakeProfile3D)).lightmaps)
  const script = `
    import {sourceHook} from './scripts/source-3d.ts'
    await sourceHook()
    const build=await import('./packages/build-3d/src/index.ts')
    const plan=build.compileSectors3D(${JSON.stringify(example)}).value
    const {shell}=build.buildSurfaces3D(plan,['north'])
    process.stdout.write(build.bakeLight3D({shell,world:build.buildWorld3D(plan)},build.coarseBakeProfile3D))`
  const other = execFileSync('node', ['--input-type=module', '-e', script])
  expect(readLightField3D(new Uint8Array(other)).lightmaps).toEqual(field.lightmaps)
  expect(Object.keys(field.lightmaps!).toSorted()).toEqual(['north', 'south'])
  for (const { charts, region, size } of atlases) {
    const { pixels, width, height } = readRgba3D(field.lightmaps![region]!)
    const occupied = new Set<number>()
    for (const chart of charts) {
      const { x, y, width: w, height: h, lightmapUV } = chart
      for (const [i, value] of lightmapUV.entries()) {
        const local = value * size - (i % 2 ? y : x)
        expect(local).toBeGreaterThanOrEqual(2)
        expect(local).toBeLessThanOrEqual((i % 2 ? h : w) - 2)
      }
      expect(x + w).toBeLessThanOrEqual(width)
      expect(y + h).toBeLessThanOrEqual(height)
      for (let row = y; row < y + h; row++)
        for (let column = x; column < x + w; column++) {
          const slot = row * width + column
          if (occupied.has(slot) || !pixels[slot * 4 + 3]) throw Error('Overlapping or unfilled chart ' + chart.id)
          const edgeX = Math.max(x + 2, Math.min(x + w - 3, column))
          const edgeY = Math.max(y + 2, Math.min(y + h - 3, row))
          const edge = edgeY * width + edgeX
          if (slot !== edge)
            for (let c = 0; c < 4; c++)
              if (pixels[4 * slot + c] !== pixels[4 * edge + c]) throw Error('Wrong gutter colour on ' + chart.id)
          occupied.add(slot)
        }
    }
  }
  const legacy = bytes.slice(0, field.bentNormals.byteOffset + field.bentNormals.length)
  legacy[36] = 1
  const old = readLightField3D(legacy)
  expect(old.lightmaps).toBeUndefined()
  expect(old.coefficients).toEqual(field.coefficients)
  expect(() => readLightField3D(bytes.subarray(0, -1))).toThrow()
})
test('RST-87 a bare surface receives sky and static lamps but no direct sun', () => {
  const origin = { x: 0, y: 0, z: 0 },
    up = { ...origin, y: 1 }
  const sun = { name: 'day', direction: up, colour: [8, 8, 8], sky: [0, 0, 0] }
  const config = settings.parse({ sunKeys: [sun] })
  const sample = () => [...traceProbe(() => undefined, origin, config, config.sunKeys[0]!, 0, up)]
  expect(sample()).toEqual([0, 0, 0])
  config.sunKeys[0]!.sky = [1, 1, 1]
  expect(sample()).toEqual([1, 1, 1])
  config.lamps.push({ position3D: up, colour: [Math.PI, 0, 0], radius: 0 })
  expect(sample()).toEqual([2, 1, 1])
})
