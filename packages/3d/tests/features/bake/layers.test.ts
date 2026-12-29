import { splats } from '../../../src/bake-write/splats.ts'
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { garmentIndex } from '../../../src/bake/visibility.ts'
import { readGlb } from '../../../src/models/model.ts'
import { readSplats } from '../../../src/models/splats.ts'
import { checked } from '../../lib/figure-fixture.ts'
import { packGlb } from '../../../src/bake.ts'
import { bake, bytes, options, json } from './fixture.ts'

test('layer decisions never name a clothing slot', () => {
  for (const folder of ['3d/src/bake', '3d/src/bake-write', 'characters/src/outfit']) {
    const root = resolve(import.meta.dir, '../../../../', folder)
    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }))
      if (file.endsWith('.ts'))
        expect(readFileSync(resolve(root, file), 'utf8'), file).not.toMatch(
          /['"`](?:shirt|coat|strap|legs|waist|rearStrap)['"`]/,
        )
  }
})

const testPoint = (x: number, z: number) => ({ x, y: 0.05, z })
function panels(width = 0.02, reverse = false) {
  const model = checked(readGlb('layers', bytes))
  const panel = (layer: number, rank: number, z: number) => ({
    ...model.meshes[0]!,
    positions: [-width, 0, z, width, 0, z, 0, 0.2, z],
    indices: reverse ? [0, 2, 1] : [0, 1, 2],
    regions: new Uint8Array(3).fill(16 + layer),
    extras: { automataLayer: layer, automataLayerOrder: rank },
  })
  const ray = { x: 0, y: 0, z: 1 }
  const hidden = garmentIndex({
    ...model,
    source: { ...model.source, extras: { automataLayerMask: 7 } },
    meshes: [panel(1, 12, 0.04), panel(2, 0, 0), panel(3, 14, 0.02)],
  })
  return { hidden, ray }
}

test('a folding cuff exposes skin while a loose layer hides fabric five centimetres below it', () => {
  const { hidden, ray } = panels()
  expect([
    hidden({ x: 0, y: 0.005, z: 0.01 }, ray, 0, 'cuff'),
    hidden({ x: 0, y: 0.005, z: 0.03 }, ray, 0, 'cuff'),
    hidden(testPoint(0, -0.01), ray, 18, 'enclosed'),
    hidden(testPoint(0, 0.043), ray, 18, 'enclosed'),
    hidden(testPoint(0, -0.03), ray, 18, 'enclosed'),
  ]).toEqual([false, false, true, true, false])
})

test('skin beyond contact needs an outward-facing panel on all sides', () => {
  const { hidden, ray } = panels(0.1)
  const point = testPoint(0, 0.02)
  expect(hidden(point, ray, 0, 'contact')).toBe(false)
  expect(hidden(point, ray, 0, 'enclosed')).toBe(true)
  expect(hidden(testPoint(0.07, 0.02), ray, 0, 'enclosed')).toBe(false)
  expect(panels(0.1, true).hidden(point, ray, 0, 'enclosed')).toBe(false)
  expect(hidden(testPoint(0, 0.03), ray, 0, 'cuff')).toBe(true)
})

test('only a higher worn layer hides a sample within four centimetres of its footprint', () => {
  const { hidden, ray } = panels()
  expect(hidden(testPoint(0, 0), ray, 18)).toBe(true)
  expect(hidden(testPoint(0, -0.0001), ray, 18)).toBe(false)
  expect(hidden(testPoint(0.016, 0), ray, 18)).toBe(false)
  expect(hidden(testPoint(0, 0), ray, 17)).toBe(false)
  expect(hidden(testPoint(0, 0), ray, 0)).toBe(true)
})

test('a textured figure writes one UV pair per splat using only the established attributes', () => {
  const source = JSON.parse(json(bytes))
  const binary = bytes.subarray(28 + bytes.readUInt32LE(12))
  const inputs = source.meshes[0].primitives[0].attributes
  const count = source.accessors[inputs.POSITION].count
  const bufferView = source.bufferViews.push({ buffer: 0, byteOffset: binary.length, byteLength: count }) - 1
  inputs['_REGION'] = source.accessors.push({ bufferView, type: 'SCALAR', count, componentType: 5121 }) - 1
  source.extras = { automataRegions: 1 }
  const data = Buffer.concat([binary, Buffer.alloc(count, 17)])
  source.buffers[0].byteLength = data.length
  const model = checked(readSplats('figure', bake(options, packGlb(source, data))))
  const attributes = model.source.meshes[0]!.primitives[0]!.attributes
  expect(Object.keys(attributes).toSorted()).toEqual(
    [
      'POSITION',
      'KHR_gaussian_splatting:ROTATION',
      'KHR_gaussian_splatting:SCALE',
      'KHR_gaussian_splatting:OPACITY',
      'KHR_gaussian_splatting:SH_DEGREE_0_COEF_0',
      '_REGION',
      '_ATLAS_UV',
      'JOINTS_0',
      'WEIGHTS_0',
    ].toSorted(),
  )
  const uv = model.splats[0]!.atlasUV!
  expect(uv).toHaveLength(options.count * 2)
  expect(uv.every(Number.isFinite)).toBe(true)
  expect(new Set(uv).size).toBeGreaterThan(1)
})

test('a narrow overlay clips inner tangents but leaves the outer shell continuous', () => {
  const model = checked(readGlb('layers', bytes))
  const panel = (region: number, left: number, right: number, z: number) => ({
    ...model.meshes[0]!,
    positions: [left, 0, z, right, 0, z, right, 0.2, z, left, 0.2, z],
    normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    indices: [0, 1, 2, 0, 2, 3],
    regions: new Uint8Array(4).fill(region),
  })
  // Two broad panels at different depths, each beside a matching strip starting at x = 0.
  const meshes = [
    panel(0, -0.05, 0.05, -0.2),
    panel(17, -0.1, 0.1, 0),
    panel(18, -0.1, 0.1, 0.1),
    panel(19, 0, 0.02, 0.01),
    panel(20, 0, 0.02, 0.11),
  ]
  const source = { ...model.source, extras: { automataRegions: 1 } }
  const cloud = splats({ ...model, meshes, source }, undefined, { ...options, interpolateBindings: true })
  const tangents = (region: number, edge: number) =>
    [...cloud.regions!.keys()].flatMap((index) => {
      const x = cloud.positions[3 * index]!
      const y = cloud.positions[3 * index + 1]!
      return cloud.regions![index] === region && x > edge - 0.003 && x < edge && y > 0.04 && y < 0.16
        ? [cloud.scales[3 * index]!, cloud.scales[3 * index + 1]!]
        : []
    })
  const inner = tangents(17, 0)
  const outer = tangents(18, 0)
  expect(inner.length).toBeGreaterThan(0)
  expect(outer.length).toBeGreaterThan(0)
  expect(new Set(inner)).toEqual(new Set([Math.fround(0.0032)]))
  expect(new Set(outer)).toEqual(new Set(tangents(18, -0.04)))
  expect(Math.min(...outer)).toBeGreaterThan(0.0032)
})
