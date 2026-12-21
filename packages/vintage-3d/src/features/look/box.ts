import type { BuiltMesh3D } from '@automataframework/3d'
import type { Vector3D } from '@automataframework/core'
import type { vintageMaterials3D } from '../material-shaders/material.ts'
/** Metre-scale UVs, except tall wood faces fit one uninterrupted 1.9 m grain repeat. */
export function vintageBox3D(
  material: keyof typeof vintageMaterials3D,
  position3D: Vector3D,
  size3D: Vector3D,
  owner: number,
): BuiltMesh3D {
  const positions = new Float32Array(108)
  const normals = new Float32Array(108)
  const tangents = new Float32Array(108)
  const uv = new Float32Array(72)
  const origin = [position3D.x, position3D.y, position3D.z]
  const size = [size3D.x, size3D.y, size3D.z]
  const corners = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 0],
    [1, 1],
    [0, 1],
  ] as const
  let i = 0
  for (const [axis, u, v] of [
    [0, 2, 1],
    [1, 0, 2],
    [2, 0, 1],
  ] as const) {
    for (const sign of [-1, 1]) {
      const direction = axis === 2 ? sign : -sign
      for (const [x, y] of corners) {
        positions[i * 3 + axis] = origin[axis]! + (sign * size[axis]!) / 2
        positions[i * 3 + u] = origin[u]! + direction * (x - 0.5) * size[u]!
        positions[i * 3 + v] = origin[v]! + (y - 0.5) * size[v]!
        normals[i * 3 + axis] = sign
        tangents[i * 3 + u] = direction
        uv[i * 2] = x * size[u]!
        uv[i * 2 + 1] = material === 'wood' && v === 1 && size3D.y >= 1.9 ? 0.08 + y * 1.7 : y * size[v]!
        i++
      }
    }
  }
  const bentNormals = new Int8Array(72)
  for (let j = 1; j < bentNormals.length; j += 2) bentNormals[j] = 127
  return {
    material,
    owner,
    positions,
    normals,
    tangents,
    uv,
    bentNormals,
    sky: new Uint8Array(36).fill(195),
    lightmapUV: new Float32Array(72),
  }
}
