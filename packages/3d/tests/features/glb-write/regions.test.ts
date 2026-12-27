import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { packGlb, writeStaticSplats } from '../../../src/bake.ts'
import { readGlb, readSplats } from '../../../src/scene.ts'
import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { bake, json, options } from '../bake/fixture.ts'

const regions = new Uint8Array([0, 137, 255])
const extras = { automataLayer: 31 }
const triangle = {
  positions: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
  rotations: new Float32Array(12),
  opacity: new Float32Array(3).fill(1),
  scales: new Float32Array(9).fill(1),
  colours: new Float32Array(9),
  regions,
  extras,
}
// Reuse the writer's position and region views for the triangle and the points.
function file(mesh: boolean, changes = {}, indices?: number[]) {
  const output = Buffer.from(writeStaticSplats(triangle))
  const source = JSON.parse(json(output))
  const primitive = source.meshes[0].primitives[0]
  const { POSITION, _REGION } = primitive.attributes
  Object.assign(source.accessors[_REGION], changes)
  if (mesh) {
    primitive.mode = 4
    primitive.attributes = { POSITION, _REGION }
    delete primitive.extensions
    delete source.extensionsUsed
    delete source.extensionsRequired
  }
  const binary = output.subarray(28 + output.readUInt32LE(12))
  if (!indices) return packGlb(source, binary)
  const bufferView = source.bufferViews.push({ buffer: 0, byteOffset: binary.length, byteLength: indices.length }) - 1
  primitive.indices =
    source.accessors.push({ bufferView, type: 'SCALAR', count: indices.length, componentType: 5121 }) - 1
  source.buffers[0].byteLength += 4
  return packGlb(source, Buffer.concat([binary, Buffer.from(indices)], binary.length + 4))
}

test('RST-104 region bytes and primitive extras round trip through both readers', () => {
  const mesh = checked(readGlb('triangle', file(true))).meshes[0]!
  const splat = checked(readSplats('points', writeStaticSplats(triangle))).splats[0]!
  for (const part of [mesh, splat]) {
    expect(part.regions).toEqual(regions)
    expect(part.extras).toEqual(extras)
  }
  const repeated = checked(readSplats('indexed', file(false, {}, [2, 0, 2, 1]))).splats[0]!
  expect(repeated.regions).toEqual(new Uint8Array([255, 0, 255, 137]))
  expect(() => writeStaticSplats({ ...triangle, regions: new Uint8Array(2) })).toThrow(RangeError)
})

test('regional mesh bakes are solid while imported discs retain their opacity', () => {
  const mesh = Buffer.from(file(true))
  const source = JSON.parse(json(mesh))
  source.extras = { automataRegions: 1 }
  const authored = packGlb(source, mesh.subarray(28 + mesh.readUInt32LE(12)))
  const baked = bake({ ...options, count: 101 }, authored)
  const values = checked(readSplats('baked', baked)).splats[0]!.opacity
  expect(new Set(values)).toEqual(new Set([1]))
  const opacity = new Float32Array(3).fill(0.88)
  const imported = writeStaticSplats({ ...triangle, opacity })
  expect(checked(readSplats('imported', imported)).splats[0]!.opacity).toEqual([...opacity])
})

test('RST-104 reject invalid _REGION accessors on meshes and splats', () => {
  for (const change of [
    { componentType: 5126 },
    { type: 'VEC2' },
    { type: 'MAT3' },
    { count: 0 },
    { count: 2 },
    { normalized: true },
  ]) {
    for (const result of [readGlb('mesh', file(true, change)), readSplats('cloud', file(false, change))]) {
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.problems[0]!.message).toContain('has invalid _REGION data')
    }
  }
})

test('RST-104 the heaviest vertex owns each splat on a reordered triangle', () => {
  const output = bake({ ...options, count: 101 }, file(true, {}, [2, 0, 1]))
  const points = checked(readSplats('baked', output)).splats[0]!
  expect(points.extras).toEqual(extras)
  expect(new Set(points.regions)).toEqual(new Set(regions))
  // The unit axes are the three corners, so xyz are their barycentric weights.
  for (let i = 0; i < points.count; i++) {
    const weights = points.positions.slice(3 * i, 3 * i + 3)
    expect(points.regions![i]).toBe(regions[weights.indexOf(Math.max(...weights))]!)
  }
})

test('RST-104 region-free bakes keep the original format 1 and 2 bytes', () => {
  for (const [format, digest] of [
    [1, '4cc36945e213fdfc6a0af98eb873b1aa51497aca0b4809d670e9edb666ece410'],
    [2, '3bba644a20811c1d04786d46a62c23f585875eff247ed968c0aedd62ae26ef52'],
  ] as const) {
    const input = bendy()
    const attributes = input.source.meshes[0]!.primitives[0]!.attributes
    if (format === 2)
      Object.assign(attributes, { _CLOTH_PARTICLES: attributes.JOINTS_0, _CLOTH_WEIGHTS: attributes.WEIGHTS_0 })
    const output = bake({ ...options, count: 101 }, glb(input))
    expect(JSON.parse(json(output)).asset.extras.automataBake.format).toBe(format)
    expect(createHash('sha256').update(output).digest('hex')).toBe(digest)
  }
})

test('optional splat atlas coordinates and covering layers preserve the original bytes when absent', () => {
  const original = writeStaticSplats(triangle)
  expect(createHash('sha256').update(original).digest('hex')).toBe(
    '74ed46bd70f3f9eb72c9d8176918bd93cba2e4750a852cdc312c0db5b168ae5b',
  )
  const atlasUV = new Float32Array([0, 1, 0.25, 0.75, 0.5, 0])
  const covered = new Uint8Array([0, 7, 255])
  for (const fields of [{}, { atlasUV }, { covered }, { atlasUV, covered }]) {
    const bytes = writeStaticSplats({ ...triangle, ...fields })
    const points = checked(readSplats('points', bytes)).splats[0]!
    expect(points.atlasUV).toEqual(fields.atlasUV)
    expect(points.covered).toEqual(fields.covered)
    expect(points.regions).toEqual(regions)
  }
  expect(() => writeStaticSplats({ ...triangle, atlasUV: atlasUV.slice(1) })).toThrow(RangeError)
  expect(() => writeStaticSplats({ ...triangle, covered: covered.slice(1) })).toThrow(RangeError)
})
