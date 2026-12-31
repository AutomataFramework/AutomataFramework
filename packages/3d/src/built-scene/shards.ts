import type { Vector3D } from '@automataframework/core'

type Triangle = { indices: [number, number, number]; material: string; cap: boolean }
/** One convex fragment in world coordinates, with the material of each triangle. */
export type Shard = { vertices: Vector3D[]; faces: Triangle[]; centre: Vector3D; volume: number }

const magic = 0x44524853 // SHRD
const version = 1
const vertexBytes = 24
const faceBytes = 16

/** Read one piece's baked Voronoi cells.
 * @param bytes - Binary shard record from the environment manifest.
 */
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
