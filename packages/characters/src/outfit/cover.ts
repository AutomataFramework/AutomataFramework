import type { Fitting3D } from '../garment-drape/fitting.ts'
import type { Garment3D } from '../recipe-outfit/outfit.ts'
import { scale3D, add3D, dot, length3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'

type Axis = 'x' | 'y' | 'z'
type Sheet = { positions: Float32Array; indices: number[] }
type Face = { a: Vector3D; ab: Vector3D; ac: Vector3D; low: Vector3D; high: Vector3D }
type Tree = { low: Vector3D; high: Vector3D; faces?: Face[]; near?: Tree; far?: Tree }
const axes: Axis[] = ['x', 'y', 'z']
const reach = 2
// A sightline this close to the skin still counts, so cloth can shift in a pose without baring a hole.
const margin = 0.03
// A ray leaves the skin it starts under within this distance.
const own = 0.02
// Every direction of a 3 by 3 by 3 cube except its centre.
const sights = Array.from({ length: 27 }, (_, i) => ({
  x: (i % 3) - 1,
  y: (Math.floor(i / 3) % 3) - 1,
  z: Math.floor(i / 9) - 1,
}))
  .filter(({ x, y, z }) => x || y || z)
  .map((sight) => normalize3D(sight))

function bound(items: { low: Vector3D; high: Vector3D }[]) {
  const pick = (choose: (...values: number[]) => number, key: 'low' | 'high') => {
    const result = { ...items[0]![key] }
    for (const item of items) for (const axis of axes) result[axis] = choose(result[axis], item[key][axis])
    return result
  }
  return { low: pick(Math.min, 'low'), high: pick(Math.max, 'high') }
}
function grow(faces: Face[]): Tree {
  const box = bound(faces)
  if (faces.length <= 6) return { ...box, faces }
  const size = subtract3D(box.high, box.low)
  const axis = axes.reduce((best, next) => (size[next] > size[best] ? next : best))
  const sorted = faces.toSorted((a, b) => a.low[axis] + a.high[axis] - b.low[axis] - b.high[axis])
  const half = sorted.length >> 1
  return { ...box, near: grow(sorted.slice(0, half)), far: grow(sorted.slice(half)) }
}
// Both tests run millions of times, so they work on plain numbers.
function strikes(from: Vector3D, ray: Vector3D, { a, ab, ac }: Face, gap: number) {
  const px = ray.y * ac.z - ray.z * ac.y,
    py = ray.z * ac.x - ray.x * ac.z,
    pz = ray.x * ac.y - ray.y * ac.x
  const area = ab.x * px + ab.y * py + ab.z * pz
  if (Math.abs(area) < 1e-14) return false
  const x = from.x - a.x,
    y = from.y - a.y,
    z = from.z - a.z
  const u = (x * px + y * py + z * pz) / area
  if (u < 0 || u > 1) return false
  const qx = y * ab.z - z * ab.y,
    qy = z * ab.x - x * ab.z,
    qz = x * ab.y - y * ab.x
  const v = (ray.x * qx + ray.y * qy + ray.z * qz) / area
  const distance = (ac.x * qx + ac.y * qy + ac.z * qz) / area
  return v >= 0 && u + v <= 1 && distance > gap && distance < reach
}
function blocked(from: Vector3D, ray: Vector3D, tree: Tree, gap = 0): boolean {
  let enter = 0,
    leave = reach
  for (const axis of axes) {
    if (!ray[axis]) {
      if (from[axis] < tree.low[axis] || from[axis] > tree.high[axis]) return false
      continue
    }
    const [first, last] = ray[axis] > 0 ? [tree.low, tree.high] : [tree.high, tree.low]
    enter = Math.max(enter, (first[axis] - from[axis]) / ray[axis])
    leave = Math.min(leave, (last[axis] - from[axis]) / ray[axis])
  }
  if (enter > leave) return false
  if (tree.faces) return tree.faces.some((face) => strikes(from, ray, face, gap))
  return blocked(from, ray, tree.near!, gap) || blocked(from, ray, tree.far!, gap)
}

const cell = (point: Vector3D) => axes.map((axis) => Math.floor(point[axis] / margin))

function facesOf({ positions, indices }: Sheet) {
  return Array.from({ length: indices.length / 3 }, (_, i): Face => {
    const [a, b, c] = [0, 1, 2].map((corner) => point3D(positions, indices[3 * i + corner]! * 3)) as [
      Vector3D,
      Vector3D,
      Vector3D,
    ]
    const corners = [a, b, c].map((point) => ({ low: point, high: point }))
    return { a, ab: subtract3D(b, a), ac: subtract3D(c, a), ...bound(corners) }
  })
}

/** Split the body into skin that can be seen and skin with cloth across every sightline. */
export function coverBody3D(body: BodyMesh, sheets: Sheet[]) {
  const cloth = sheets.flatMap(facesOf)
  if (!cloth.length) return { seen: body.indices, hidden: [] }
  const tree = grow(cloth),
    flesh = grow(facesOf(body))
  const points = Array.from({ length: body.positions.length / 3 }, (_, i) => point3D(body.positions, 3 * i))
  const bare = points.map((point, i) => {
    const normal = point3D(body.normals, 3 * i)
    // Start under the skin so cloth that rests on it still counts.
    const from = add3D(point, scale3D(normal, -0.003))
    return (
      !blocked(from, normal, tree) ||
      sights.some((ray) => dot(ray, normal) > 0.3 && !blocked(from, ray, tree) && !blocked(from, ray, flesh, own))
    )
  })
  const cells = new Map<string, Vector3D[]>()
  for (const [i, point] of points.entries())
    if (bare[i]) {
      const key = cell(point).join()
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key)!.push(point)
    }
  const near = points.map((point, i) => {
    if (bare[i]) return true
    const [x, y, z] = cell(point) as [number, number, number]
    for (let k = 0; k < 27; k++) {
      const key = [x + (k % 3) - 1, y + (Math.floor(k / 3) % 3) - 1, z + Math.floor(k / 9) - 1].join()
      if (cells.get(key)?.some((other) => length3D(subtract3D(other, point)) < margin)) return true
    }
    return false
  })
  const seen: number[] = [],
    hidden: number[] = []
  for (let i = 0; i < body.indices.length; i += 3) {
    const corners = body.indices.slice(i, i + 3)
    ;(corners.some((index) => near[index]) ? seen : hidden).push(...corners)
  }
  return { seen, hidden }
}

// Turns already measure the fraction of a girth. A sling gives a width
// in metres instead, so convert it at each vertex's height.
const bandShare = 1 / 6
export function bandVertices(
  fitting: Fitting3D,
  item: Garment3D,
  layer: { positions: Float32Array; patches: { width: number; height: number }[] },
) {
  const { positions, patches } = layer
  const bands = new Set<number>()
  let start = 0
  for (const [panel, { nu, nv, on, around, width }] of item.panels.entries()) {
    const patch = patches[panel]!
    const belt = on === 'band' || (on === 'torso' && patch.height < patch.width * bandShare)
    const end = start + nu * nv
    for (let index = start; index < end; index++) {
      const share = on.startsWith('sling')
        ? (width ?? 0.044) / (2 * Math.PI * fitting.figure(item.hang).girth(positions[3 * index + 1]!, 0))
        : Math.abs(around[1] - around[0])
      if (on !== 'hat' && on !== 'head' && (belt || share < bandShare)) bands.add(index)
    }
    start = end
  }
  if (bands.size === start && start > 0) for (let i = start; i < positions.length / 3; i++) bands.add(i)
  return bands
}
