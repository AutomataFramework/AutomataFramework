import { cross, dot, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { Crossing, Filters } from './tint/tint.ts'
import type { BuiltScene } from '@automataframework/3d/scene'

export function vertex3D(values: Float32Array, index: number) {
  return { x: values[index]!, y: values[index + 1]!, z: values[index + 2]! }
}
export function along(origin: Vector3D, direction: Vector3D, distance: number) {
  return {
    x: origin.x + direction.x * distance,
    y: origin.y + direction.y * distance,
    z: origin.z + direction.z * distance,
  }
}
type Face = { id: number; a: Vector3D; ab: Vector3D; ac: Vector3D; normal: Vector3D; min: Vector3D; max: Vector3D }
type Hit = { normal: Vector3D; position3D: Vector3D; distance: number }
/** Tests whether geometry blocks a light ray. */
export type Occlusion = {
  (origin: Vector3D, direction: Vector3D, limit?: number): Hit | undefined
  shadow?: (origin: Vector3D, direction: Vector3D, limit: number) => boolean
  closest?: (origin: Vector3D, direction: Vector3D, into: Hit) => boolean
}
const axes = ['x', 'y', 'z'] as const
function bounds(points: Vector3D[], choose: typeof Math.min, initial: number) {
  const result = { x: initial, y: initial, z: initial }
  for (const point of points) for (const axis of axes) result[axis] = choose(result[axis], point[axis])
  return result
}

// Minimize the area a ray can enter times the number of triangles behind it.
function partition(faces: Face[]) {
  const costs = new Float64Array(faces.length)
  let best = Infinity,
    middle = Math.floor(faces.length / 2),
    order = faces
  for (const axis of axes) {
    const centre = (face: Face) => face.min[axis] + face.max[axis]
    const sorted = faces.toSorted((a, b) => centre(a) - centre(b) || a.id - b.id)
    for (const forward of [true, false]) {
      const min = bounds([], Math.min, Infinity),
        max = bounds([], Math.max, -Infinity)
      for (let count = 1; count < faces.length; count++) {
        const split = forward ? count : faces.length - count
        const face = sorted[forward ? split - 1 : split]!
        for (const key of axes) {
          min[key] = Math.min(min[key], face.min[key])
          max[key] = Math.max(max[key], face.max[key])
        }
        const { x, y, z } = subtract3D(max, min)
        const cost = (x * y + y * z + z * x) * count
        if (forward) costs[split] = cost
        else if (Math.min(count, split) * 16 >= faces.length && cost + costs[split]! < best) {
          best = cost + costs[split]!
          middle = split
          order = sorted
        }
      }
    }
  }
  return [order.slice(0, middle), order.slice(middle)] as const
}
function movingOwners(anatomy?: Uint8Array) {
  const moving = new Set<number>()
  if (anatomy) {
    const file = Buffer.from(anatomy)
    const { extras } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
    for (const { id, kit } of extras?.instances ?? [])
      if (kit === 'door-leaf' || kit === 'shutters') moving.add(extras.owners['anatomy:' + id])
  }
  return moving
}
/**
 * Creates a ray occlusion test for static geometry.
 * @param scene - Built scene to inspect.
 * @param assets - Additional asset triangles.
 * @param anatomy - Packed detail geometry.
 */
export function lightOcclusion(scene: BuiltScene, assets: readonly Float32Array[] = [], anatomy?: Uint8Array) {
  return bakeOcclusion(scene, assets, anatomy).cast
}

export function bakeOcclusion(
  scene: BuiltScene,
  assets: readonly Float32Array[] = [],
  anatomy?: Uint8Array,
  filters?: Filters,
) {
  const faces: Face[] = []
  const moving = movingOwners(anatomy)
  const fixed = scene.meshes.filter((mesh) => !moving.has(mesh.owner) && !mesh.material?.startsWith('decal-'))
  const transmission = filters && new Map<number, Crossing['filter']>()
  for (const { positions, material } of [
    ...fixed,
    ...assets.map((points) => ({ positions: points, material: undefined })),
  ]) {
    const filter = material && filters?.[material]
    for (let index = 0; index < positions.length; index += 9) {
      const a = vertex3D(positions, index),
        b = vertex3D(positions, index + 3),
        c = vertex3D(positions, index + 6)
      const ab = subtract3D(b, a),
        ac = subtract3D(c, a)
      if (filter) transmission?.set(faces.length, filter)
      faces.push({
        id: faces.length,
        a,
        ab,
        ac,
        normal: normalize3D(cross(ab, ac)),
        min: bounds([a, b, c], Math.min, Infinity),
        max: bounds([a, b, c], Math.max, -Infinity),
      })
    }
  }
  // Node slots 0..5 are pairs of bounds. Branches store child offsets,
  // leaves store a half-open triangle range with the end negated.
  const nodes = new Float64Array(Math.max(1, faces.length * 2) * 8)
  const triangles = new Float64Array(faces.length * 10)
  let next = 0,
    cursor = 0
  function build(group: Face[]): number {
    const node = next
    next += 8
    const min = bounds(
      group.map((face) => face.min),
      Math.min,
      Infinity,
    )
    const max = bounds(
      group.map((face) => face.max),
      Math.max,
      -Infinity,
    )
    nodes.set([min.x, max.x, min.y, max.y, min.z, max.z], node)
    if (group.length > 3) {
      const [left, right] = partition(group)
      nodes[node + 6] = build(left)
      nodes[node + 7] = build(right)
    } else {
      nodes[node + 6] = cursor
      for (const { a, ab, ac, id } of group) {
        triangles.set([a.x, a.y, a.z, ab.x, ab.y, ab.z, ac.x, ac.y, ac.z, id], cursor)
        cursor += 10
      }
      nodes[node + 7] = -cursor
    }
    return node
  }
  build(faces)
  const normals = faces.map((face) => face.normal)
  const stack = new Int32Array(next / 8)
  function traverse(origin: Vector3D, direction: Vector3D, limit: number, into?: Crossing) {
    const { x: ox, y: oy, z: oz } = origin,
      { x: dx, y: dy, z: dz } = direction
    const invX = 1 / dx,
      invY = 1 / dy,
      invZ = 1 / dz
    const parallel = dx === 0 || dy === 0 || dz === 0
    let distance = limit,
      hit = -1,
      count = 1
    stack[0] = 0
    while (count) {
      const node = stack[--count]!
      // Parallel rays on either boundary are inside the slab for the whole segment.
      if (
        parallel &&
        ((dx === 0 && (ox < nodes[node]! || ox > nodes[node + 1]!)) ||
          (dy === 0 && (oy < nodes[node + 2]! || oy > nodes[node + 3]!)) ||
          (dz === 0 && (oz < nodes[node + 4]! || oz > nodes[node + 5]!)))
      )
        continue
      const x0 = (nodes[node]! - ox) * invX,
        x1 = (nodes[node + 1]! - ox) * invX
      const y0 = (nodes[node + 2]! - oy) * invY,
        y1 = (nodes[node + 3]! - oy) * invY
      const z0 = (nodes[node + 4]! - oz) * invZ,
        z1 = (nodes[node + 5]! - oz) * invZ
      const nearX = dx === 0 ? -Infinity : Math.min(x0, x1),
        farX = dx === 0 ? Infinity : Math.max(x0, x1)
      const nearY = dy === 0 ? -Infinity : Math.min(y0, y1),
        farY = dy === 0 ? Infinity : Math.max(y0, y1)
      const nearZ = dz === 0 ? -Infinity : Math.min(z0, z1),
        farZ = dz === 0 ? Infinity : Math.max(z0, z1)
      const near = Math.max(nearX, nearY, nearZ, 0)
      const far = Math.min(farX, farY, farZ, distance)
      // Reciprocal rounding can separate coincident slab edges. Pad only the box test.
      if (near > far * (1 + 4 * Number.EPSILON)) continue
      const start = nodes[node + 6]!,
        end = nodes[node + 7]!
      if (end > 0) {
        stack[count++] = end
        stack[count++] = start
        continue
      }
      for (let i = start; i < -end; i += 10) {
        const cx = triangles[i + 6]!,
          cy = triangles[i + 7]!,
          cz = triangles[i + 8]!
        const px = dy * cz - dz * cy,
          py = dz * cx - dx * cz,
          pz = dx * cy - dy * cx
        const bx = triangles[i + 3]!,
          by = triangles[i + 4]!,
          bz = triangles[i + 5]!
        const det = bx * px + by * py + bz * pz
        if (Math.abs(det) < 1e-12) continue
        const tx = ox - triangles[i]!,
          ty = oy - triangles[i + 1]!,
          tz = oz - triangles[i + 2]!
        const u = (tx * px + ty * py + tz * pz) / det
        if (u < -1e-10 || u > 1 + 1e-10) continue
        const qx = ty * bz - tz * by,
          qy = tz * bx - tx * bz,
          qz = tx * by - ty * bx
        const v = (dx * qx + dy * qy + dz * qz) / det
        if (v < -1e-10 || u + v > 1 + 1e-10) continue
        const depth = (cx * qx + cy * qy + cz * qz) / det
        const id = triangles[i + 9]!
        if (depth > 1e-6 && (depth < distance || (depth === distance && id < hit))) {
          if (!into) return true
          distance = depth
          hit = id
        }
      }
    }
    if (hit < 0 || !into) return false
    if (transmission) into.filter = transmission.get(hit)
    const normal = normals[hit]!
    const flip = dot(normal, direction) > 0
    into.normal.x = flip ? 0 - normal.x : normal.x
    into.normal.y = flip ? 0 - normal.y : normal.y
    into.normal.z = flip ? 0 - normal.z : normal.z
    into.position3D.x = ox + dx * distance
    into.position3D.y = oy + dy * distance
    into.position3D.z = oz + dz * distance
    into.distance = distance
    return true
  }
  const scratch = { normal: { x: 0, y: 0, z: 0 }, position3D: { x: 0, y: 0, z: 0 }, distance: 0 }
  function cast(origin: Vector3D, direction: Vector3D, limit = Infinity) {
    if (!traverse(origin, direction, limit, scratch)) return
    return { normal: { ...scratch.normal }, position3D: { ...scratch.position3D }, distance: scratch.distance }
  }
  cast.shadow = (origin: Vector3D, direction: Vector3D, limit: number) => traverse(origin, direction, limit)
  cast.closest = (origin: Vector3D, direction: Vector3D, into: Hit) => traverse(origin, direction, Infinity, into)
  const crossing = (origin: Vector3D, direction: Vector3D, into: Crossing, limit: number) =>
    traverse(origin, direction, limit, into)
  return { cast, crossing }
}
