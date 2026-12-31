import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { cross, dot, subtract3D, type Vector3D } from '@automataframework/core'
import { fracture3D } from '../../../src/fracture/cells.ts'
import { clipCell, type Shard } from '../../../src/fracture/clip.ts'
import { decodeShards, encodeShards } from '../../../src/fracture/record.ts'
import { pieces, polygons, rimCase, settings } from './cases.ts'

function plane(first: Vector3D, second: Vector3D, third: Vector3D) {
  const normal = cross(subtract3D(second, first), subtract3D(third, first))
  expect(dot(normal, normal)).toBeGreaterThan(0)
  return (point: Vector3D) => dot(normal, subtract3D(point, first))
}

function checkShard(
  { vertices, faces, centre, volume }: Shard,
  piece: (typeof pieces)[number]['piece'],
  inside: string,
) {
  expect(volume).toBeGreaterThan(0)
  const sides = piece.faces.map(({ indices: [first, second, third], material }) => ({
    distance: plane(piece.vertices[first]!, piece.vertices[second]!, piece.vertices[third]!),
    material,
  }))
  for (const { distance } of sides) expect(distance(centre)).toBeLessThan(0)
  const edges = new Set<string>()
  let measured = 0
  for (const { indices, material, cap } of faces) {
    const [first, second, third] = indices
    const distance = plane(vertices[first]!, vertices[second]!, vertices[third]!)
    expect(distance(centre)).toBeLessThan(0)
    measured -= distance(centre) / 6
    const side = sides.find((candidate) =>
      indices.every((index) => Math.abs(candidate.distance(vertices[index]!)) < 1e-10),
    )
    expect(cap).toBe(!side)
    expect(material).toBe(side?.material ?? inside)
    for (const [index, start] of indices.entries()) {
      const end = indices[(index + 1) % 3]!
      edges.add(start + ':' + end)
    }
  }
  expect(measured).toBeCloseTo(volume, 10)
  expect(faces.some((face) => face.cap)).toBe(true)
  expect(edges.size).toBe(faces.length * 3)
  for (const edge of edges) expect(edges.has(edge.split(':').toReversed().join(':'))).toBe(true)
}

for (const { piece, volume, centre } of pieces) {
  test('closed outward shards conserve volume and centre of mass for a prism of volume ' + volume, () => {
    for (const options of settings) {
      const shards = fracture3D(piece, options)
      expect(shards).toHaveLength(options.cells)
      for (const shard of shards) checkShard(shard, piece, options.inside)
      const sum = shards.reduce((total, shard) => total + shard.volume, 0)
      expect(Math.abs(sum - volume) / volume).toBeLessThanOrEqual(1e-4)
      for (const axis of ['x', 'y', 'z'] as const) {
        const moment = shards.reduce((total, shard) => total + shard.centre[axis] * shard.volume, 0)
        expect(moment / sum).toBeCloseTo(centre[axis], 10)
      }
    }
  })
}

test('a bisector through opposite cube edges leaves a closed half with the triangular prism centroid', () => {
  const cube = pieces[1]!.piece
  const site = { x: 2.25, y: -0.75, z: 3.5 }
  const opposite = { x: 2.75, y: -0.25, z: 3.5 }
  const shard = clipCell(polygons(cube), site, [site, opposite], 'cut')
  checkShard(shard, cube, 'cut')
  expect(shard.volume).toBeCloseTo(0.5, 12)
  expect(shard.centre.x).toBeCloseTo(2 + 1 / 3, 12)
  expect(shard.centre.y).toBeCloseTo(-1 + 1 / 3, 12)
  expect(shard.centre.z).toBeCloseTo(3.5, 12)
})

for (const count of [3, 4]) {
  test('a second cut preserves all ' + count + ' collinear vertices on the previous cap rim', () => {
    const { piece, shards, volume } = rimCase(count)
    for (const shard of shards) {
      checkShard(shard, piece, 'cut')
      expect(shard.vertices.filter(({ x, y }) => x === 3 && y === 4)).toHaveLength(count)
    }
    expect(shards.reduce((sum, shard) => sum + shard.volume, 0)).toBeCloseTo(volume, 10)
  })
}

test('a cell with overflowing volume is rejected', () => {
  const site = { x: 0, y: 0, z: 0 }
  const mesh = polygons(pieces[1]!.piece)
  for (const face of mesh)
    face.points = face.points.map(({ x, y, z }) => ({
      x: (x - 2.5) * 1e103,
      y: (y + 0.5) * 1e103,
      z: (z - 3.5) * 1e103,
    }))
  expect(() => clipCell(mesh, site, [site], 'cut')).toThrow()
})

function digests(runtime: string) {
  return execFileSync(runtime, [join(import.meta.dirname, 'cases.ts')], { encoding: 'utf8' })
    .trim()
    .split(/\r?\n/)
}

test('Node and Bun round-trip each mesh and encode identical bytes', () => {
  const expected = digests('node')
  expect(new Set(expected).size).toBe(pieces.length * settings.length + 2)
  expect(digests('bun')).toEqual(expected)
}, 30000)

const piece = pieces[0]!.piece
const options = settings[0]!
test('the seed determines the mesh and the record respects byte offsets and little-endian fields', () => {
  const shards = fracture3D(piece, options)
  const bytes = encodeShards(shards)
  expect(encodeShards(fracture3D(piece, options))).toEqual(bytes)
  expect(fracture3D(piece, { ...options, seed: 1 })).not.toEqual(shards)
  expect([...bytes.subarray(0, 12)]).toEqual([83, 72, 82, 68, 1, 0, 0, 0, 4, 0, 0, 0])
  const padded = new Uint8Array(bytes.length + 2)
  padded.set(bytes, 1)
  expect(decodeShards(padded.subarray(1, -1))).toEqual(shards)
  expect(() => decodeShards(bytes.subarray(0, -1))).toThrow()
  expect(() => decodeShards(padded.subarray(1))).toThrow()
  for (const index of [0, 4, bytes.length - 1]) expect(() => decodeShards(bytes.with(index, 255))).toThrow()
})

test('invalid site counts and seeds are rejected', () => {
  for (const cells of [3, 4.5, 65]) expect(() => fracture3D(piece, { ...options, cells })).toThrow(RangeError)
  for (const seed of [-1, 1.5, 2147483648]) expect(() => fracture3D(piece, { ...options, seed })).toThrow(RangeError)
})

test('invalid piece geometry and inseparable sites are rejected', () => {
  const { vertices, faces } = pieces[1]!.piece
  expect(() => fracture3D({ vertices: [], faces: [] }, options)).toThrow('Empty fracture bounds')
  const flat = vertices.map((point) => ({ ...point, z: 0 }))
  expect(() => fracture3D({ vertices: flat, faces }, options)).toThrow('Empty fracture bounds')
  const inward: typeof faces = faces.map(({ indices: [first, second, third], material }) => ({
    indices: [first, third, second],
    material,
  }))
  expect(() => fracture3D({ vertices, faces: inward }, options)).toThrow('outward faces')
  const tiny = vertices.map(({ x, y, z }) => ({ x: x * 1e-200, y: y * 1e-200, z: z * 1e-200 }))
  expect(() => fracture3D({ vertices: tiny, faces: [] }, options)).toThrow('Cannot separate')
})

const shard = fracture3D(piece, options)[0]!

function encodeCentreX(x: number) {
  return encodeShards([{ ...shard, centre: { ...shard.centre, x } }])
}

test('encoding rejects non-finite numbers and canonicalizes signed zero', () => {
  for (const value of [NaN, Infinity, -Infinity]) expect(() => encodeCentreX(value)).toThrow('Invalid shard number')
  expect(encodeCentreX(-0)).toEqual(encodeCentreX(0))
  expect(Object.is(decodeShards(encodeCentreX(-0))[0]!.centre.x, 0)).toBe(true)
})

function record() {
  const faces = shard.faces.map((face) => ({ ...face, material: 'x' }))
  const bytes = encodeShards([{ ...shard, faces }])
  // Skip the 16-byte header and a single length-prefixed one-byte name.
  const fields = new DataView(bytes.buffer, 16 + 4 + 1)
  return { bytes, fields }
}

test('decoding rejects truncated or invalid UTF-8 material names', () => {
  const { bytes } = record()
  expect(() => decodeShards(bytes.subarray(0, 20))).toThrow('Truncated material')
  expect(() => decodeShards(bytes.with(20, 255))).toThrow(TypeError)
})

test('decoding rejects non-finite numbers and invalid shard dimensions', () => {
  for (const value of [NaN, Infinity, -Infinity]) {
    const { bytes, fields } = record()
    fields.setFloat64(0, value, true)
    expect(() => decodeShards(bytes)).toThrow('Invalid shard number')
  }
  for (const volume of [0, -1]) {
    const { bytes, fields } = record()
    fields.setFloat64(24, volume, true)
    expect(() => decodeShards(bytes)).toThrow('Invalid shard dimensions')
  }
  for (const offset of [32, 36]) {
    const { bytes, fields } = record()
    fields.setUint32(offset, 3, true)
    expect(() => decodeShards(bytes)).toThrow('Invalid shard dimensions')
  }
})

test('decoding rejects out-of-bounds and repeated vertex indices', () => {
  for (const indices of [
    [shard.vertices.length, 0, 1],
    [0, 0, 1],
    [0, 1, 1],
    [0, 1, 0],
  ]) {
    const { bytes, fields } = record()
    const firstFace = 40 + shard.vertices.length * 24
    for (const [index, value] of indices.entries()) fields.setUint32(firstFace + index * 4, value, true)
    expect(() => decodeShards(bytes)).toThrow('Invalid shard face')
  }
})
