import type { checkPoses } from '@automataframework/3d/bake'
import type { Vector3D } from '@automataframework/core'
import type { shapeFace } from '../body/face.ts'
import { posed, poseMatrices } from '../garment-support/support.ts'
type BodyMesh = ReturnType<typeof shapeFace>
const cell = (value: number) => Math.floor(value * 100)

// Project along three nonparallel lines. A closed surface contributes an odd
// number of hits on each side of an interior point. Open seams can lose one hit.
function crossing(vertices: Float64Array, indices: Uint32Array, slope: number, bounds: Uint32Array) {
  const count = vertices.length / 3
  const xs = new Float64Array(count),
    columns = new Int32Array(count),
    ys = new Int32Array(count)
  for (let i = 0; i < count; i++) {
    xs[i] = vertices[i * 3]! + slope * vertices[i * 3 + 2]!
    columns[i] = cell(xs[i]!)
    ys[i] = cell(vertices[i * 3 + 1]!)
  }
  let left = Infinity,
    bottom = Infinity,
    right = -Infinity,
    topRow = -Infinity
  for (let i = 0; i < count; i++) {
    left = Math.min(left, columns[i]!)
    right = Math.max(right, columns[i]!)
    bottom = Math.min(bottom, ys[i]!)
    topRow = Math.max(topRow, ys[i]!)
  }
  const width = right - left + 1,
    height = topRow - bottom + 1
  const starts = new Uint32Array(width * height + 1)
  // A line can contribute two votes only within the depth range of its bin.
  const near = new Float32Array(starts.length).fill(-Infinity)
  const far = new Float32Array(starts.length).fill(Infinity)
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]!,
      b = indices[i + 1]!,
      c = indices[i + 2]!
    const low = Math.min(columns[a]!, columns[b]!, columns[c]!) - left
    const high = Math.max(columns[a]!, columns[b]!, columns[c]!) - left
    const top = Math.max(ys[a]!, ys[b]!, ys[c]!)
    const za = vertices[3 * a + 2]!,
      zb = vertices[3 * b + 2]!,
      zc = vertices[3 * c + 2]!
    const lo = Math.min(za, zb, zc) - 0.000001,
      hi = Math.max(za, zb, zc) + 0.000001
    const start = (Math.min(ys[a]!, ys[b]!, ys[c]!) - bottom) * width + low
    const end = (top - bottom) * width + low
    const span = high - low
    bounds[i] = start
    bounds[i + 1] = end
    bounds[i + 2] = span
    for (let row = start; row <= end; row += width) {
      for (let j = row; j <= row + span; j++) {
        starts[j]!++
        near[j] = Math.max(near[j]!, hi)
        far[j] = Math.min(far[j]!, lo)
      }
    }
  }
  for (let i = 1; i < starts.length; i++) starts[i]! += starts[i - 1]!
  const Entries = indices.length <= 0x10000 ? Uint16Array : Uint32Array
  const entries = new Entries(starts.at(-1)!)
  for (let i = 0; i < bounds.length; i += 3) {
    const end = bounds[i + 1]!,
      span = bounds[i + 2]!
    for (let row = bounds[i]!; row <= end; row += width)
      for (let j = row; j <= row + span; j++) entries[--starts[j]!] = i
  }
  function spans(p: Vector3D) {
    const col = cell(p.x + slope * p.z) - left,
      row = cell(p.y) - bottom
    if (col < 0 || col >= width || row < 0 || row >= height) return false
    const bin = row * width + col
    return p.z <= near[bin]! && p.z >= far[bin]!
  }
  function votes(p: Vector3D, needBoth: boolean, signed: boolean) {
    const x = p.x + slope * p.z
    const col = Math.floor(x * 100) - left,
      row = Math.floor(p.y * 100) - bottom
    if (col < 0 || col >= width || row < 0 || row >= height) return 0
    const bin = row * width + col
    if (needBoth && (p.z > near[bin]! || p.z < far[bin]!)) return 0
    let ahead = 0,
      behind = 0
    const end = starts[bin + 1]!
    for (let j = starts[bin]!; j < end; j++) {
      const i = entries[j]!
      const first = indices[i]!,
        second = indices[i + 1]!,
        third = indices[i + 2]!
      const a = vertices[first * 3 + 1]!,
        b = vertices[second * 3 + 1]!,
        c = vertices[third * 3 + 1]!
      if ((p.y < a && p.y < b && p.y < c) || (p.y > a && p.y > b && p.y > c)) continue
      const ax = xs[first]!,
        dx = xs[second]! - ax,
        ex = xs[third]! - ax,
        dy = b - a,
        ey = c - a
      const det = dx * ey - dy * ex
      if (!det) continue
      const u = ((x - ax) * ey - (p.y - a) * ex) / det
      if (u < 0 || u > 1) continue
      const v = ((p.y - a) * dx - (x - ax) * dy) / det
      if (v < 0 || u + v > 1) continue
      const az = vertices[first * 3 + 2]!
      const z = az + u * (vertices[second * 3 + 2]! - az) + v * (vertices[third * 3 + 2]! - az)
      const winding = det > 0 ? 1 : -1
      if (z > p.z) ahead = signed ? ahead + winding : ahead ^ 1
      if (z < p.z) behind = signed ? behind + winding : behind ^ 1
    }
    return signed ? Number(ahead > 0) + Number(behind < 0) : ahead + behind
  }
  return Object.assign(votes, { spans })
}

type Poses = ReturnType<typeof checkPoses>
export function obstacles(body: BodyMesh, checks: Poses) {
  const triangles = Uint32Array.from(body.indices)
  // Each projection can reuse the triangle bounds buffer once its bins are filled.
  const bounds = new Uint32Array(triangles.length)
  let rest: Float64Array
  return poseMatrices(body, checks).map((transform, index) => {
    const joint = checks[index]!.rotations.findIndex((value, i) => value !== checks[0]!.rotations[i]) >> 2
    const moved = body.rig.joints.map((_, i) => {
      for (; i >= 0; i = body.rig.joints[i]!.parent) if (i === joint) return true
      return false
    })
    const vertices = new Float64Array(body.positions.length)
    if (!index) rest = vertices
    const changed = new Uint8Array(vertices.length / 3)
    const scratch = { x: 0, y: 0, z: 0 }
    for (let i = 0; i < vertices.length; i += 3) {
      scratch.x = body.positions[i]!
      scratch.y = body.positions[i + 1]!
      scratch.z = body.positions[i + 2]!
      const p = posed(scratch, body, i / 3, transform, scratch)
      vertices[i] = p.x
      vertices[i + 1] = p.y
      vertices[i + 2] = p.z
      if (p.x !== rest[i] || p.y !== rest[i + 1] || p.z !== rest[i + 2]) changed[i / 3] = 1
    }
    let left = Infinity,
      rightEdge = -Infinity,
      bottom = Infinity,
      top = -Infinity,
      back = Infinity,
      frontEdge = -Infinity
    for (let i = 0; i < body.indices.length; i += 3) {
      if (!(changed[body.indices[i]!] || changed[body.indices[i + 1]!] || changed[body.indices[i + 2]!])) continue
      for (let k = i; k < i + 3; k++) {
        const j = 3 * body.indices[k]!
        left = Math.min(left, rest[j]!, vertices[j]!)
        rightEdge = Math.max(rightEdge, rest[j]!, vertices[j]!)
        bottom = Math.min(bottom, rest[j + 1]!, vertices[j + 1]!)
        top = Math.max(top, rest[j + 1]!, vertices[j + 1]!)
        back = Math.min(back, rest[j + 2]!, vertices[j + 2]!)
        frontEdge = Math.max(frontEdge, rest[j + 2]!, vertices[j + 2]!)
      }
    }
    const box = (p: Vector3D) =>
      joint < 0 || (p.x >= left && p.x <= rightEdge && p.y >= bottom && p.y <= top && p.z >= back && p.z <= frontEdge)
    // Distant hands and feet often never enter a panel's swept bounds.
    let front: ReturnType<typeof crossing> | undefined,
      diagonal: ReturnType<typeof crossing> | undefined,
      right: ReturnType<typeof crossing> | undefined
    function inside(world: Vector3D, signed = false) {
      front ??= crossing(vertices, triangles, 0, bounds)
      diagonal ??= crossing(vertices, triangles, 1.5, bounds)
      right ??= crossing(vertices, triangles, -1.5, bounds)
      // With no line spanning the query, each contributes at most one vote.
      if (!front.spans(world) && !diagonal.spans(world) && !right.spans(world)) return false
      const first = front(world, false, signed)
      // Four votes decide the result. After a miss both remaining lines must span the point.
      if (!first && !right.spans(world)) return false
      const votes = first + diagonal(world, first === 0, signed)
      return votes === 4 || (votes >= 2 && votes + right(world, votes === 2, signed) > 3)
    }
    return { inside, transform, joint, moved, box, scratch }
  })
}
