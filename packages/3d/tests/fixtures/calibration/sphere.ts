import type { BuiltMesh } from '../../../src/index.ts'
import type { Vector3D } from '@automataframework/core'
/**
 * Builds a sphere for comparing material response.
 * @param centre - Sphere centre.
 * @param radius - Sphere radius.
 * @param material - Surface name.
 * @param owner - Picking ID.
 */
export function calibrationSphere(centre: Vector3D, radius: number, material: string, owner: number): BuiltMesh {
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

/**
 * Builds two rows of calibration spheres with increasing roughness.
 * @param centre - Reference position.
 * @param owner - First picking ID.
 * @param materials - Table receiving the sample materials.
 */
export function calibrationRows(
  centre: Vector3D,
  owner: number,
  materials: Record<string, Partial<import('../../../src/look-engine/surface/settings.ts').Material>>,
) {
  return Array.from({ length: 20 }, (_, i) => {
    const [metallic, column] = [Number(i >= 10), i % 10] as const
    const name = 'sample' + i
    const albedo = metallic ? [1, 0.6, 0.17] : [0.18, 0.18, 0.18]
    materials[name] = { calibration: !metallic, metallic, roughness: 0.05 + 0.95 * (column / 9) ** 2, albedo }
    const x = centre.x + (column < 5 ? -1 : 1) * (0.65 + 0.39 * (column < 5 ? 4 - column : column - 5))
    const sphere = calibrationSphere({ x, y: centre.y + metallic * 0.43, z: centre.z }, 0.18, name, owner + i)
    sphere.sky.fill(255)
    return sphere
  })
}
