import { Box3, Triangle, Vector3 } from 'three/webgpu'
import { partition } from '../../geometry/partition.ts'

export type Sample = { vertices: Float32Array; offset: number; u: number; v: number; layer: number }

function position({ vertices, offset }: Sample, corner = 0) {
  return new Vector3().fromArray(vertices, offset + 11 * corner)
}

export function target(point: Sample, mesh: boolean) {
  const centre = position(point)
  const triangle = mesh ? new Triangle(centre.clone(), position(point, 1), position(point, 2)) : undefined
  triangle?.getMidpoint(centre)
  return { point, centre, triangle }
}

type Target = ReturnType<typeof target>
type Branch = { bounds: Box3; start: number; end: number; children?: [Branch, Branch] }

// Mesh normals and the shortest rotated splat axis both start at component three.
function sameSide(origin: Target, candidate: Target) {
  const a = origin.point.vertices,
    b = candidate.point.vertices
  for (let i = 0; i < (origin.triangle ? 3 : 1); i++) {
    const x = origin.point.offset + 11 * i + 3
    for (let j = 0; j < (candidate.triangle ? 3 : 1); j++) {
      const y = candidate.point.offset + 11 * j + 3
      if (a[x]! * b[y]! + a[x + 1]! * b[y + 1]! + a[x + 2]! * b[y + 2]! <= 0) return false
    }
  }
  return true
}

// Split by centre but prune by the whole triangle, including edges across the split.
export function locator(points: Target[]) {
  const order = Int32Array.from(points, (_, i) => i)
  const at = (index: number, axis: number) => points[index]!.centre.getComponent(axis)
  function build(start: number, end: number, axis: number): Branch {
    const bounds = new Box3()
    if (end - start <= 8) {
      for (let i = start; i < end; i++) {
        const { centre, triangle } = points[order[i]!]!
        if (triangle) bounds.expandByPoint(triangle.a).expandByPoint(triangle.b).expandByPoint(triangle.c)
        else bounds.expandByPoint(centre)
      }
      return { bounds, start, end }
    }
    partition(order, start, end, axis, at)
    const middle = (start + end) >>> 1
    const next = (axis + 1) % 3
    const left = build(start, middle, next),
      right = build(middle, end, next)
    bounds.union(left.bounds).union(right.bounds)
    return { bounds, start, end, children: [left, right] }
  }
  const root = build(0, points.length, 0)
  const closest = new Vector3()
  return (origin: Target) => {
    const { centre } = origin
    let best: Target | undefined, fallback: Target | undefined
    let distance = Infinity,
      nearest = Infinity
    const gap = (branch: Branch) => branch.bounds.clampPoint(centre, closest).distanceToSquared(centre)
    function visit({ start, end, children }: Branch, minimum: number) {
      if (minimum >= distance) return
      if (children) {
        const [left, right] = children
        const a = gap(left),
          b = gap(right)
        if (a <= b) {
          visit(left, a)
          visit(right, b)
        } else {
          visit(right, b)
          visit(left, a)
        }
        return
      }
      for (let i = start; i < end; i++) {
        const candidate = points[order[i]!]!
        const point = candidate.triangle?.closestPointToPoint(centre, closest) ?? candidate.centre
        const squared = centre.distanceToSquared(point)
        if (squared >= distance) continue
        if (squared < nearest) {
          fallback = candidate
          nearest = squared
        }
        if (sameSide(origin, candidate)) {
          best = candidate
          distance = squared
        }
      }
    }
    visit(root, 0)
    return best ?? fallback
  }
}

export function projected(point: Sample, { triangle, point: garment }: Target) {
  if (!triangle) return garment
  const closest = triangle.closestPointToPoint(position(point), new Vector3())
  const weights = triangle.getBarycoord(closest, new Vector3())
  if (!weights) return garment
  const { vertices, offset, layer } = garment
  const blend = (i: number) => weights.x * vertices[i]! + weights.y * vertices[i + 11]! + weights.z * vertices[i + 22]!
  return { u: blend(offset + 6), v: blend(offset + 7), layer }
}
