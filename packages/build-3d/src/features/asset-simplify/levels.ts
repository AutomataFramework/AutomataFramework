import type { Model3D } from '@automataframework/3d/scene'
import { add, cost, edges, plane } from '../asset-quadrics/edges.ts'
type Mesh = Model3D['meshes'][number]
export const triangles = (meshes: Mesh[]) => meshes.reduce((sum, m) => sum + m.indices.length / 3, 0)

export function simplify(meshes: Mesh[], limit: number) {
  if (triangles(meshes) <= limit) return meshes
  const points: number[][] = [],
    quadrics: number[][] = [],
    locked = new Set<number>()
  const original: number[] = []
  const positions = new Map<string, number>()
  const parts = meshes.map((mesh) => {
    const identical = new Map<string, number>()
    const width = (mesh.colours.length * 3) / mesh.positions.length
    const ids = mesh.indices.map((index) => {
      const point = mesh.positions.slice(index * 3, index * 3 + 3)
      const key = point.join(',')
      const attributes = [
        ...point,
        ...mesh.coordinates.slice(index * 2, index * 2 + 2),
        ...mesh.normals.slice(index * 3, index * 3 + 3),
        ...mesh.colours.slice(index * width, index * width + width),
      ].join(',')
      const known = identical.get(attributes)
      if (known !== undefined) return known
      const id = points.length
      points.push(point)
      quadrics.push(Array(16).fill(0))
      original.push(index)
      identical.set(attributes, id)
      const prior = positions.get(key)
      if (prior !== undefined) {
        locked.add(prior)
        locked.add(id)
      }
      positions.set(key, id)
      return id
    })
    const faces: number[][] = []
    for (let i = 0; i < ids.length; i += 3) {
      const face = ids.slice(i, i + 3)
      const matrix = plane(points[face[0]!]!, points[face[1]!]!, points[face[2]!]!)
      for (const id of face) add(quadrics[id]!, matrix)
      faces.push(face)
    }
    return { mesh, faces, width }
  })
  // Keep a witness for each extreme, including at least one incident triangle.
  for (let axis = 0; axis < 3; axis++)
    for (const sign of [-1, 1])
      locked.add(points.reduce((best, p, i) => (sign * p[axis]! > sign * points[best]![axis]! ? i : best), 0))
  function folds(face: number[], from: number, to: number) {
    if (face.includes(to)) return false
    const corner = face.indexOf(from)
    const a = points[face[(corner + 1) % 3]!]!,
      b = points[face[(corner + 2) % 3]!]!
    function component(point: number[], i: number, j: number) {
      return (b[i]! - a[i]!) * (point[j]! - a[j]!) - (b[j]! - a[j]!) * (point[i]! - a[i]!)
    }
    let dot = 0
    for (let axis = 0; axis < 3; axis++) {
      const next = (axis + 1) % 3
      dot += component(points[from]!, axis, next) * component(points[to]!, axis, next)
    }
    return dot <= 0
  }
  let remaining = triangles(meshes)
  while (remaining > limit) {
    const heap = edges()
    const incident = points.map(() => new Set<number[]>())
    const owners = new Map<number[], (typeof parts)[number]>()
    for (const part of parts)
      for (const face of part.faces) {
        owners.set(face, part)
        for (const from of face) {
          incident[from]!.add(face)
          if (locked.has(from)) continue
          for (const to of face)
            if (to !== from) {
              const point = points[to]!,
                combined = quadrics[from]!.slice()
              add(combined, quadrics[to]!)
              const length = point.reduce((sum, value, i) => sum + (value - points[from]![i]!) ** 2, 0)
              heap.push({ from, to, error: cost(combined, point), length })
            }
        }
      }
    const changed = new Set<number>(),
      removed = new Set<number[]>()
    const counts = new Map(parts.map((part) => [part, part.faces.length]))
    for (let edge = heap.pop(); edge && remaining > limit; edge = heap.pop()) {
      const { from, to } = edge
      if (changed.has(from) || changed.has(to)) continue
      const faces = [...incident[from]!]
      const lost = faces.filter((face) => face.includes(to))
      const part = owners.get(faces[0]!)!
      if (!lost.length || lost.length >= counts.get(part)! || faces.some((face) => folds(face, from, to))) continue
      if (
        lost.some((face) =>
          face.some(
            (id) => locked.has(id) && [...incident[id]!].every((other) => removed.has(other) || lost.includes(other)),
          ),
        )
      )
        continue
      for (const face of faces) {
        for (const id of face) changed.add(id)
        if (face.includes(to)) removed.add(face)
        else face[face.indexOf(from)] = to
      }
      add(quadrics[to]!, quadrics[from]!)
      remaining -= lost.length
      counts.set(part, counts.get(part)! - lost.length)
    }
    if (!removed.size) break
    for (const part of parts) part.faces = part.faces.filter((face) => !removed.has(face))
  }
  return parts.map(({ mesh, faces, width }) => {
    const ids = faces.flat(),
      unique = [...new Set(ids)]
    const offsets = new Map(unique.map((id, i) => [id, i]))
    const copy = (values: number[], stride: number) =>
      unique.flatMap((id) => values.slice(original[id]! * stride, (original[id]! + 1) * stride))
    return {
      attributes: mesh.attributes,
      material: mesh.material,
      positions: copy(mesh.positions, 3),
      normals: copy(mesh.normals, 3),
      coordinates: copy(mesh.coordinates, 2),
      colours: copy(mesh.colours, width),
      indices: ids.map((id) => offsets.get(id)!),
    }
  })
}
