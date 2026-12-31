import type { Vector3D } from '@automataframework/core'
import type { Shard } from './clip.ts'

const magic = 0x44524853 // SHRD
const version = 1
const vertexBytes = 24
const faceBytes = 16

export function encodeShards(shards: Shard[]) {
  const materials = new Map<string, number>()
  let length = 16
  for (const { faces, vertices } of shards) {
    length += 40 + vertices.length * vertexBytes + faces.length * faceBytes
    for (const { material } of faces) if (!materials.has(material)) materials.set(material, materials.size)
  }
  const encoder = new TextEncoder()
  const names = [...materials.keys()].map((name) => encoder.encode(name))
  for (const name of names) length += 4 + name.length
  const bytes = new Uint8Array(length)
  const view = new DataView(bytes.buffer)
  let offset = 0
  function integer(value: number) {
    view.setUint32(offset, value, true)
    offset += 4
  }
  function scalar(value: number) {
    if (!Number.isFinite(value)) throw Error('Invalid shard number.')
    view.setFloat64(offset, value === 0 ? 0 : value, true)
    offset += 8
  }
  function point({ x, y, z }: Vector3D) {
    scalar(x)
    scalar(y)
    scalar(z)
  }
  integer(magic)
  integer(version)
  integer(shards.length)
  integer(names.length)
  for (const name of names) {
    integer(name.length)
    bytes.set(name, offset)
    offset += name.length
  }
  for (const { centre, volume, vertices, faces } of shards) {
    point(centre)
    scalar(volume)
    integer(vertices.length)
    integer(faces.length)
    for (const vertex of vertices) point(vertex)
    for (const { indices, material, cap } of faces) {
      for (const index of indices) integer(index)
      integer(2 * materials.get(material)! + Number(cap))
    }
  }
  return bytes
}

export { decodeShards } from '@automataframework/3d/scene'
