import { dot3D, type Vector3D } from '@automataframework/core'
import type { Bound3D } from '../garment-detail/patch.ts'

export type Facet3D = readonly [Bound3D, Bound3D, Bound3D]
type Hit3D = { distance: number; facet: Facet3D; shares: [number, number, number] }

export const facets3D = (vertices: Bound3D[], indices: number[]): Facet3D[] =>
  Array.from({ length: indices.length / 3 }, (_, i) => [
    vertices[indices[3 * i]!]!,
    vertices[indices[3 * i + 1]!]!,
    vertices[indices[3 * i + 2]!]!,
  ])

/** Find where a ray leaves the outermost of these triangles. The ray needs unit length. */
export function cast3D(from: Vector3D, ray: Vector3D, facets: readonly Facet3D[]) {
  let best: Hit3D | undefined
  for (const facet of facets) {
    const [{ point: a }, { point: b }, { point: c }] = facet
    const [bx, by, bz] = [b.x - a.x, b.y - a.y, b.z - a.z]
    const [cx, cy, cz] = [c.x - a.x, c.y - a.y, c.z - a.z]
    const px = ray.y * cz - ray.z * cy,
      py = ray.z * cx - ray.x * cz,
      pz = ray.x * cy - ray.y * cx
    const area = bx * px + by * py + bz * pz
    if (Math.abs(area) < 1e-14) continue
    const [x, y, z] = [from.x - a.x, from.y - a.y, from.z - a.z]
    const u = (x * px + y * py + z * pz) / area
    if (u < 0 || u > 1) continue
    const qx = y * bz - z * by,
      qy = z * bx - x * bz,
      qz = x * by - y * bx
    const v = (ray.x * qx + ray.y * qy + ray.z * qz) / area
    const distance = (cx * qx + cy * qy + cz * qz) / area
    if (v < 0 || u + v > 1 || distance <= (best?.distance ?? 0)) continue
    best = { distance, facet, shares: [1 - u - v, u, v] }
  }
  return best
}

/** `cast3D` for many unit rays from one point within one plane, which only the triangles that plane cuts can stop. */
export function slice3D(from: Vector3D, normal: Vector3D, facets: readonly Facet3D[]) {
  const level = dot3D(from, normal)
  const cut = facets.filter((facet) => {
    const [a, b, c] = facet.map(({ point }) => dot3D(point, normal) - level) as [number, number, number]
    return Math.min(a, b, c) <= 1e-9 && Math.max(a, b, c) >= -1e-9
  })
  return (ray: Vector3D) => cast3D(from, ray, cut)
}
