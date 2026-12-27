import type { Vector3D } from '@automataframework/core'
import type { BuiltMesh } from '../../src/index.ts'

// Both the decal wall and the glass pane have a one-metre square front.
export function panel(material: 'brick' | 'glass', owner: number, z: number, depth: number): BuiltMesh {
  return roomBox(material, { x: 0, y: 0, z }, { x: 1, y: 1, z: depth }, owner)
}

export function roomBox(material: string, centre: Vector3D, size: Vector3D, owner: number): BuiltMesh {
  const origin = [centre.x, centre.y, centre.z]
  const lengths = [size.x, size.y, size.z]
  const positions = new Float32Array(108)
  const normals = new Float32Array(108)
  const tangents = new Float32Array(108)
  const uv = new Float32Array(72)
  const bentNormals = new Int8Array(72)
  let vertex = 0
  for (const [face, across, up] of [
    [0, 2, 1],
    [1, 0, 2],
    [2, 0, 1],
  ] as const) {
    for (const sign of [-1, 1]) {
      const direction = face === 2 ? sign : -sign
      for (const corner of [0, 1, 3, 0, 3, 2]) {
        const x = corner & 1,
          y = corner >> 1
        const offset = vertex * 3
        positions[offset + face] = origin[face]! + (sign * lengths[face]!) / 2
        positions[offset + across] = origin[across]! + direction * (x - 0.5) * lengths[across]!
        positions[offset + up] = origin[up]! + (y - 0.5) * lengths[up]!
        normals[offset + face] = sign
        tangents[offset + across] = direction
        uv.set([x * lengths[across]!, y * lengths[up]!], vertex * 2)
        bentNormals[vertex * 2 + 1] = 127
        vertex++
      }
    }
  }
  return {
    positions,
    normals,
    tangents,
    uv,
    bentNormals,
    owner,
    material,
    sky: new Uint8Array(36).fill(195),
    lightmapUV: new Float32Array(72),
  }
}
