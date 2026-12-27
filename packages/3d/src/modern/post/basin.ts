import type { BuiltMesh } from '../../index.ts'
import { cross, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { Water } from '../water-low/pond.ts'

// A sloping inner lip meets the water at its authored bounds. The open bottom uses the scene floor.
/**
 * Builds the sloped basin rim around the water bounds.
 * @param owner - Picking ID for the basin.
 */
export function basin({ bounds, height }: Water, owner: number): BuiltMesh {
  const [left, back, right, front] = bounds
  const positions: number[] = [],
    normals: number[] = [],
    tangents: number[] = [],
    coordinates: number[] = []
  const profile = [
    [-0.24, 0],
    [0.096, height + 0.08],
    [0.12, height + 0.1],
    [0.25, height + 0.1],
    [0.27, height + 0.08],
    [0.27, 0],
  ] as const
  function corner(index: number, [offset, y]: readonly [number, number]) {
    return {
      x: index === 0 || index === 3 ? left - offset : right + offset,
      y,
      z: index < 2 ? back - offset : front + offset,
    }
  }
  function face(a: Vector3D, b: Vector3D, c: Vector3D, d: Vector3D) {
    const tangent = normalize3D(subtract3D(b, a))
    const normal = normalize3D(cross(tangent, subtract3D(d, a)))
    for (const p of [a, b, c, a, c, d]) {
      positions.push(p.x, p.y, p.z)
      normals.push(normal.x, normal.y, normal.z)
      tangents.push(tangent.x, tangent.y, tangent.z)
      coordinates.push(p.x, p.z)
    }
  }
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4
    for (let j = 1; j < profile.length; j++) {
      const a = profile[j - 1]!,
        b = profile[j]!
      face(corner(i, a), corner(next, a), corner(next, b), corner(i, b))
    }
  }
  const uv = new Float32Array(coordinates)
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    tangents: new Float32Array(tangents),
    uv,
    lightmapUV: uv,
    sky: new Uint8Array(uv.length / 2).fill(255),
    bentNormals: new Int8Array(uv.length),
    owner,
    material: 'stone',
  }
}
