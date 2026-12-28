import type { BuiltMesh } from '../../../src/index.ts'
import type { Vector3D } from '@automataframework/core'
/**
 * Builds a box for material calibration.
 * @param centre - Box centre.
 * @param size - Dimensions along each axis.
 * @param material - Surface name.
 * @param owner - Picking ID.
 */
export function calibrationBox(centre: Vector3D, size: number, material: string, owner: number): BuiltMesh {
  const positions = [],
    normals = [],
    tangents = [],
    coordinates = []
  const axes = [centre.x, centre.y, centre.z]
  for (let face = 0; face < 3; face++)
    for (const sign of [-1, 1]) {
      const across = (face + 1) % 3
      for (const index of [0, 1, 2, 2, 1, 3]) {
        const u = (index & 1) - 0.5,
          v = (index >> 1) - 0.5
        for (const [axis, c] of axes.entries()) {
          positions.push(c + size * (axis === face ? sign * 0.5 : axis === across ? sign * u : v))
          normals.push(axis === face ? sign : 0)
          tangents.push(axis === across ? sign : 0)
        }
        coordinates.push(0.5 + u * size, 0.5 + v * size)
      }
    }
  const uv = new Float32Array(coordinates)
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    tangents: new Float32Array(tangents),
    uv,
    lightmapUV: uv,
    sky: new Uint8Array(36),
    bentNormals: new Int8Array(72),
    owner,
    material,
    probePivot3D: centre,
  }
}
