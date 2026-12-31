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

export function decodeShards(bytes: Uint8Array): Shard[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 0
  function integer() {
    const value = view.getUint32(offset, true)
    offset += 4
    return value
  }
  function scalar() {
    const value = view.getFloat64(offset, true)
    offset += 8
    if (!Number.isFinite(value)) throw Error('Invalid shard number.')
    return value
  }
  const point = () => ({ x: scalar(), y: scalar(), z: scalar() })
  if (integer() !== magic || integer() !== version) throw Error('Unknown shard record.')
  const count = integer(),
    names = integer()
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  const materials: string[] = []
  for (let index = 0; index < names; index++) {
    const length = integer()
    if (offset + length > bytes.length) throw Error('Truncated material.')
    materials.push(decoder.decode(bytes.subarray(offset, offset + length)))
    offset += length
  }

  const shards: Shard[] = []
  while (shards.length < count) {
    const centre = point(),
      volume = scalar()
    const vertexCount = integer(),
      faceCount = integer()
    if (
      volume <= 0 ||
      vertexCount < 4 ||
      faceCount < 4 ||
      offset + vertexCount * vertexBytes + faceCount * faceBytes > bytes.length
    )
      throw Error('Invalid shard dimensions.')
    const vertices = Array.from({ length: vertexCount }, point)
    const faces: Shard['faces'] = []
    while (faces.length < faceCount) {
      const indices: [number, number, number] = [integer(), integer(), integer()]
      const tag = integer()
      const material = materials[tag >>> 1]
      if (
        material === undefined ||
        indices.some((index) => index >= vertexCount) ||
        indices[0] === indices[1] ||
        indices[1] === indices[2] ||
        indices[0] === indices[2]
      )
        throw Error('Invalid shard face.')
      faces.push({ indices, material, cap: (tag & 1) === 1 })
    }
    shards.push({ centre, volume, vertices, faces })
  }
  if (offset !== bytes.length) throw Error('Trailing shard bytes.')
  return shards
}
