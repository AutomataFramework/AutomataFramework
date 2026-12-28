import { blend3D } from '../garment-detail/patch.ts'
import { add3D, scale3D, subtract3D, dot, normalize3D, type Vector3D } from '@automataframework/core'
import { point3D } from '../garment-cut/garment-fit.ts'
import type { stitchGarment } from '../garment-cut/seams.ts'
import { cast3D, type Facet3D } from './cast.ts'

const reach = 0.04
const cell = (value: number) => Math.floor(value / reach)
const key = (x: number, y: number, z: number) => (x * 4096 + y) * 4096 + z

function index(facets: readonly Facet3D[]) {
  const grid = new Map<number, Facet3D[]>()
  for (const facet of facets) {
    const [a, b, c] = facet
    const bounds = (axis: keyof Vector3D) =>
      [
        cell(Math.min(a.point[axis], b.point[axis], c.point[axis])) - 1,
        cell(Math.max(a.point[axis], b.point[axis], c.point[axis])) + 1,
      ] as const
    const [left, right] = bounds('x'),
      [bottom, top] = bounds('y'),
      [back, front] = bounds('z')
    for (let x = left; x <= right; x++)
      for (let y = bottom; y <= top; y++)
        for (let z = back; z <= front; z++) {
          const id = key(x, y, z)
          const bucket = grid.get(id)
          if (bucket) bucket.push(facet)
          else grid.set(id, [facet])
        }
  }
  return (point: Vector3D, normal: Vector3D) => {
    const near = grid.get(key(cell(point.x), cell(point.y), cell(point.z)))
    if (!near) return
    const hit = cast3D(
      subtract3D(point, scale3D(normal, reach)),
      normal,
      near.filter(([a]) => dot(normal, a.normal) > 0.72),
    )
    if (hit && hit.distance < 2 * reach) return hit
  }
}

export function stack(
  mesh: ReturnType<typeof stitchGarment>,
  facets: readonly Facet3D[],
  thickness: number,
  sling: boolean,
  axis?: Vector3D,
) {
  const surface = index(facets)
  const { positions, normals, indices, joints, weights } = mesh
  const room = 2 * thickness + (sling ? 0.004 : 0)
  const count = positions.length / 3
  const shifts = new Float64Array(count)
  function contact(corners: number[]) {
    let point = { x: 0, y: 0, z: 0 },
      normal = { ...point }
    for (const i of corners) {
      point = add3D(point, point3D(positions, 3 * i))
      normal = add3D(normal, point3D(normals, 3 * i))
    }
    point = scale3D(point, 1 / corners.length)
    const radial = axis ? normalize3D({ x: point.x - axis.x, y: 0, z: point.z - axis.z }) : normalize3D(normal)
    const hit = surface(point, radial)
    if (!hit) return
    // Crossing limbs can project onto a panel near a socket. Only stack faces
    // carried by a common joint, except a sling that takes its binding from the cloth.
    if (!sling && !axis && !corners.every((i) => hit.facet.some((vertex) => vertex.joints[0]?.[0] === joints[4 * i])))
      return
    for (const i of corners) shifts[i] = Math.max(shifts[i]!, hit.distance - reach + room)
    if (corners.length !== 1) return
    const start = 4 * corners[0]!
    const { joints: top } = blend3D(hit.facet.map((v, at) => [v, hit.shares[at]!]))
    if (!sling && !top.some(([joint, weight]) => weight > 0.1 && joint === joints[start])) return
    for (let slot = 0; slot < 4; slot++) {
      joints[start + slot] = top[slot]?.[0] ?? 0
      weights[start + slot] = top[slot]?.[1] ?? 0
    }
  }
  for (let i = 0; i < count; i++) contact([i])
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]!,
      b = indices[i + 1]!,
      c = indices[i + 2]!
    contact([a, b, c])
    contact([a, b])
    contact([b, c])
    contact([c, a])
  }
  for (let i = 0; i < count; i++) {
    const origin = point3D(positions, 3 * i)
    const direction = axis ? normalize3D({ x: origin.x - axis.x, y: 0, z: origin.z - axis.z }) : point3D(normals, 3 * i)
    const p = add3D(origin, scale3D(direction, shifts[i]!))
    positions.set([p.x, p.y, p.z], 3 * i)
  }
}
