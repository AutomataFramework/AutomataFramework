import { clamp, cross, dot, normalize3D, subtract3D } from '@automataframework/core'
import type { Mesh } from '../../models/model.ts'
export const lower = (a: number, b: number, c = a) => (a < b ? (a < c ? a : c) : b < c ? b : c)
export const upper = (a: number, b: number, c = a) => (a > b ? (a > c ? a : c) : b > c ? b : c)
export const vertexPoint = (values: number[], index: number) => ({
  x: values[index * 3]!,
  y: values[index * 3 + 1]!,
  z: values[index * 3 + 2]!,
})
export const key = (x: number, y: number, z: number) => (x * 4096 + y) * 4096 + z
export function boundaries(mesh: Mesh) {
  const counts = new Map<number, number>()
  const edge = (a: number, b: number) => lower(a, b) * mesh.positions.length + upper(a, b)
  const { indices } = mesh
  for (let i = 0; i < indices.length; i++) {
    const id = edge(indices[i]!, indices[i % 3 === 2 ? i - 2 : i + 1]!)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return (corners: number[]) =>
    corners.flatMap((a, i) => {
      const b = corners[(i + 1) % 3]!
      if (counts.get(edge(a, b)) !== 1) return []
      const start = vertexPoint(mesh.positions, a)
      const delta = subtract3D(vertexPoint(mesh.positions, b), start)
      return [{ start, tangent: normalize3D(delta), length: Math.sqrt(dot(delta, delta)) }]
    })
}
export type Border = ReturnType<ReturnType<typeof boundaries>>
export function samplePoint(values: number[], corners: number[], shares: number[]) {
  const axis = (offset: number) =>
    corners.reduce((sum, vertex, i) => sum + shares[i]! * values[3 * vertex + offset]!, 0)
  return { x: axis(0), y: axis(1), z: axis(2) }
}
// Pick the least crowded of several uniform samples. Neighbouring triangles
// share a grid so narrow faces and UV seams do not create rows of gaps.
export function spread(random: () => number, cell: number) {
  const grid = new Map<number, number[]>()
  return (positions: number[], corners: number[], radius: number) => {
    let best = -1,
      selected = 0
    let shares: number[] = [],
      point: number[] = []
    for (let trial = 0; trial < 8; trial++) {
      const root = Math.sqrt(random()),
        third = random()
      const candidate = [1 - root, root * (1 - third), root * third]
      const axis = (i: number) =>
        corners.reduce((sum, vertex, j) => sum + positions[vertex * 3 + i]! * candidate[j]!, 0)
      const x = axis(0),
        y = axis(1),
        z = axis(2)
      const column = Math.floor(x / cell),
        row = Math.floor(y / cell),
        depth = Math.floor(z / cell)
      const limit = clamp(radius, 0, cell) ** 2
      let distance = limit
      for (let a = column - 1; a <= column + 1; a++)
        for (let b = row - 1; b <= row + 1; b++)
          for (let c = depth - 1; c <= depth + 1; c++) {
            const near = grid.get(key(a, b, c))
            if (!near) continue
            for (let i = 0; i < near.length; i += 3)
              distance = clamp((x - near[i]!) ** 2 + (y - near[i + 1]!) ** 2 + (z - near[i + 2]!) ** 2, 0, distance)
          }
      if (distance <= best) continue
      best = distance
      shares = candidate
      point = [x, y, z]
      selected = key(column, row, depth)
      if (best >= limit) break
    }
    const bucket = grid.get(selected) ?? []
    bucket.push(...point)
    grid.set(selected, bucket)
    return shares
  }
}

export function spacing(region: number, density: { face: number; hands: number }) {
  if (region === 4 || (region >= 8 && region <= 10))
    return (region === 8 ? 0.00102 : region === 9 ? 0.00108 : 0.002) * Math.sqrt(4 / density.face)
  if (region >= 16) return 0.0029
  if (region === 2 || region === 3) return 0.0032 * Math.sqrt(3 / density.hands)
  return region === 5 ? 0.0028 : region === 1 ? 0.0032 : 0.0042
}

// Sum horizontal cross sections in centimetre slices. A bin stores the
// projected area crossing it divided by its height, an average girth.
export function girths(mesh: Mesh, lengths = new Map<number, number>()) {
  const { positions, indices } = mesh
  for (let i = 0; i < indices.length; i += 3) {
    const a = vertexPoint(positions, indices[i]!)
    const b = vertexPoint(positions, indices[i + 1]!)
    const c = vertexPoint(positions, indices[i + 2]!)
    const first = Math.floor(100 * lower(a.y, b.y, c.y))
    const last = Math.floor(100 * upper(a.y, b.y, c.y))
    const normal = cross(subtract3D(b, a), subtract3D(c, a))
    const length = (50 * Math.sqrt(normal.x ** 2 + normal.z ** 2)) / (last - first + 1)
    for (let row = first; row <= last; row++) lengths.set(row, (lengths.get(row) ?? 0) + length)
  }
  return lengths
}
