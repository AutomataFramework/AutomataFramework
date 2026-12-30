import {
  add3D,
  clamp,
  cross,
  distance3D,
  normalize3D,
  scale3D,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import { z } from 'zod'

const tile = z
  .object({
    vertices: z.array(z.number()).refine((values) => values.length % 3 === 0),
    polys: z.array(z.object({ vertices: z.array(z.int().nonnegative()).min(3) })),
  })
  .refine(({ vertices, polys }) =>
    polys.every((polygon) => polygon.vertices.every((index) => index * 3 < vertices.length)),
  )

export const navigationFile = z.object({
  format: z.literal(1),
  mesh: z.object({ tiles: z.record(z.string(), tile) }),
})

function tileOrder(one: string, two: string) {
  const integer = /^-?\d+$/
  const first = integer.test(one)
  const second = integer.test(two)
  if (first !== second) return first ? -1 : 1
  if (first) {
    const difference = BigInt(one) - BigInt(two)
    if (difference) return difference < 0 ? -1 : 1
  }
  return one < two ? -1 : one > two ? 1 : 0
}

export function polygonsOf(file: unknown) {
  const { tiles } = navigationFile.parse(file).mesh
  return Object.keys(tiles)
    .toSorted(tileOrder)
    .flatMap((key) => {
      const { vertices, polys } = tiles[key]!
      const points = Array.from({ length: vertices.length / 3 }, (_, index) => ({
        x: vertices[index * 3]!,
        y: vertices[index * 3 + 1]!,
        z: vertices[index * 3 + 2]!,
      }))
      return polys.map((polygon) => polygon.vertices.map((index) => points[index]!))
    })
}

function closestOnEdge(point: Vector3D, start: Vector3D, end: Vector3D) {
  const length = distance3D(start, end)
  if (!length) return start
  // The cosine rule gives the fraction along this finite edge.
  const near = distance3D(start, point)
  const far = distance3D(end, point)
  const fraction = clamp((length * length + near * near - far * far) / (2 * length * length))
  return add3D(start, scale3D(subtract3D(end, start), fraction))
}

function closestOnTriangle(point: Vector3D, first: Vector3D, second: Vector3D, third: Vector3D) {
  const normal = normalize3D(cross(subtract3D(second, first), subtract3D(third, first)))
  // The double cross removes the component normal to the walkable surface.
  const projected = add3D(first, cross(normal, cross(subtract3D(point, first), normal)))
  function inside(start: Vector3D, end: Vector3D) {
    return cross(subtract3D(end, start), subtract3D(projected, start)).y * normal.y >= 0
  }
  if (normal.y && inside(first, second) && inside(second, third) && inside(third, first)) return projected
  const edges = [
    closestOnEdge(point, first, second),
    closestOnEdge(point, second, third),
    closestOnEdge(point, third, first),
  ]
  return edges.reduce((best, next) => (distance3D(point, next) < distance3D(point, best) ? next : best))
}

export function closest(point: Vector3D, polygon: readonly Vector3D[]) {
  let position = polygon[0]!
  for (let index = 2; index < polygon.length; index++) {
    const candidate = closestOnTriangle(point, polygon[0]!, polygon[index - 1]!, polygon[index]!)
    if (distance3D(point, candidate) < distance3D(point, position)) position = candidate
  }
  return { position, distance: distance3D(point, position) }
}

export function snap(polygons: readonly (readonly Vector3D[])[], point: Vector3D) {
  let best: { index: number; position: Vector3D; distance: number } | undefined
  for (const [index, polygon] of polygons.entries()) {
    const candidate = closest(point, polygon)
    if (candidate.distance <= 0.5 && (!best || candidate.distance < best.distance)) best = { index, ...candidate }
  }
  return best
}
