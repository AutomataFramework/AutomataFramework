import { cross3D, dot3D, normalize3D, subtract3D, length3D } from '@automataframework/core'
import { primitive3D, type Primitive3D, type Point3D } from '../kit-primitives/geometry.ts'

type PartTag = 'structural' | 'detail'
type Group = {
  material: string
  positions: number[]
  normals: number[]
  uv: number[]
  parts: { tag: PartTag; first: number; count: number }[]
}
export function kitBuilder3D() {
  const groups = new Map<string, Group>()
  let total = 0
  function add(
    primitive: Primitive3D,
    position3D: Point3D,
    material: string,
    tag: PartTag,
    axis: 'x' | 'y' | 'z' = 'z',
  ) {
    const group: Group = groups.get(material) ?? { material, positions: [], normals: [], uv: [], parts: [] }
    groups.set(material, group)
    const first = group.positions.length / 3
    const faces = primitive3D(primitive)
    total += faces.length
    if (total > 100000) throw Error('Too many kit triangles.')
    const [dx, dy, dz] = position3D
    for (const face of faces) {
      const points = face.map(([x, y, z]) => {
        if (axis === 'x') return { x: z + dx, y: y + dy, z: dz - x }
        if (axis === 'y') return { x: x + dx, y: z + dy, z: dz - y }
        return { x: x + dx, y: y + dy, z: z + dz }
      })
      const edge = subtract3D(points[1]!, points[0]!)
      const area = cross3D(edge, subtract3D(points[2]!, points[0]!))
      const length = length3D(area)
      if (!Number.isFinite(length) || !length) throw Error('Degenerate kit triangle.')
      const normal = normalize3D(area)
      const reference = Math.abs(normal.y) < 0.95 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 }
      const u = normalize3D(cross3D(reference, normal)),
        v = cross3D(normal, u)
      for (const point of points) {
        group.positions.push(point.x, point.y, point.z)
        group.normals.push(normal.x, normal.y, normal.z)
        group.uv.push(dot3D(point, u), dot3D(point, v))
      }
    }
    group.parts.push({ tag, first, count: faces.length * 3 })
  }
  return { add, finish: () => [...groups.values()] }
}
