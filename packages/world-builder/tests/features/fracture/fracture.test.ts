import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { cross, dot, subtract3D, type Vector3D } from '@automataframework/core'
import { fracture3D } from '../../../src/fracture/cells.ts'
import { clipCell, type Shard } from '../../../src/fracture/clip.ts'
import { decodeShards, encodeShards } from '../../../src/fracture/record.ts'
import { pieces, settings } from './cases.ts'

function plane(first: Vector3D, second: Vector3D, third: Vector3D) {
  const normal = cross(subtract3D(second, first), subtract3D(third, first))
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
  const polygons = cube.faces.map(({ indices, material }) => ({
    points: indices.map((index) => cube.vertices[index]!),
    material,
    cap: false,
  }))
  const site = { x: 2.25, y: -0.75, z: 3.5 }
  const opposite = { x: 2.75, y: -0.25, z: 3.5 }
  const shard = clipCell(polygons, site, [site, opposite], 'cut')
  checkShard(shard, cube, 'cut')
  expect(shard.volume).toBeCloseTo(0.5, 12)
  expect(shard.centre.x).toBeCloseTo(2 + 1 / 3, 12)
  expect(shard.centre.y).toBeCloseTo(-1 + 1 / 3, 12)
  expect(shard.centre.z).toBeCloseTo(3.5, 12)
})

function digests(runtime: string) {
  return execFileSync(runtime, [join(import.meta.dirname, 'cases.ts')], { encoding: 'utf8' })
    .trim()
    .split(/\r?\n/)
}

test('Node and Bun round-trip each mesh and encode identical bytes', () => {
  const expected = digests('node')
  expect(new Set(expected).size).toBe(pieces.length * settings.length)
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
