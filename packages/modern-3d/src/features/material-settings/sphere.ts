import type { BuiltMesh3D } from '@automataframework/3d'
import type { Vector3D } from '@automataframework/core'
export function calibrationSphere3D(centre: Vector3D, radius: number, material: string, owner: number): BuiltMesh3D {
  const normals: number[] = [],
    positions: number[] = [],
    tangents: number[] = [],
    coordinates: number[] = []
  function vertex(column: number, row: number) {
    const u = column / 40,
      v = row / 24,
      a = u * 2 * Math.PI,
      b = (v - 0.5) * Math.PI
    const x = Math.cos(a) * Math.cos(b),
      y = Math.sin(b),
      z = Math.sin(a) * Math.cos(b)
    normals.push(x, y, z)
    tangents.push(-Math.sin(a), 0, Math.cos(a))
    positions.push(centre.x + radius * x, centre.y + radius * y, centre.z + radius * z)
    coordinates.push(u, v)
  }
  for (let i = 0; i < 40; i++)
    for (let j = 0; j < 24; j++) {
      vertex(i, j)
      vertex(i, j + 1)
      vertex(i + 1, j)
      vertex(i + 1, j)
      vertex(i, j + 1)
      vertex(i + 1, j + 1)
    }
  const uv = new Float32Array(coordinates)
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    tangents: new Float32Array(tangents),
    uv,
    lightmapUV: uv,
    sky: new Uint8Array(uv.length / 2),
    bentNormals: new Int8Array(uv.length),
    owner,
    material,
  }
}
