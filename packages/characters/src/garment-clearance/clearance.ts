import { bakeDigest, checkPoses } from '@automataframework/3d/bake'
import { add3D, scale3D, length3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { shapeFace } from '../body/face.ts'
import { posed, poseMatrices } from '../garment-support/support.ts'
import { point, vertexSolver, unitSphere, clearVertex, type Mesh } from '../garment-support/clearance.ts'
import { guard } from './guard.ts'
type BodyMesh = ReturnType<typeof shapeFace>
const cell = (value: number) => Math.floor(value * 100)

// Project along three nonparallel lines. A closed surface contributes an odd
// number of hits on each side of an interior point. Open seams can lose one hit.
function crossing(vertices: Float64Array, indices: Uint32Array, slope: number) {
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
  function scan(entries?: Uint32Array) {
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
      for (let y = Math.min(ys[a]!, ys[b]!, ys[c]!); y <= top; y++) {
        const row = (y - bottom) * width
        for (let j = row + low; j <= row + high; j++) {
          if (entries) entries[--starts[j]!] = i
          else {
            starts[j]!++
            near[j] = Math.max(near[j]!, hi)
            far[j] = Math.min(far[j]!, lo)
          }
        }
      }
    }
  }
  scan()
  for (let i = 1; i < starts.length; i++) starts[i]! += starts[i - 1]!
  const entries = new Uint32Array(starts.at(-1)!)
  scan(entries)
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
    for (let j = starts[bin]!; j < starts[bin + 1]!; j++) {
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
const grids = new Map<string, ReturnType<typeof obstacles>>()
function obstacles(body: BodyMesh, checks: Poses) {
  const triangles = Uint32Array.from(body.indices)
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
      front ??= crossing(vertices, triangles, 0)
      diagonal ??= crossing(vertices, triangles, 1.5)
      right ??= crossing(vertices, triangles, -1.5)
      // With no line spanning the query, each contributes at most one vote.
      if (!front.spans(world) && !diagonal.spans(world) && !right.spans(world)) return false
      const first = front(world, false, signed)
      const votes = first + diagonal(world, first === 0, signed)
      return votes >= 2 && votes + right(world, votes === 2, signed) > 3
    }
    return { inside, transform, joint, moved, box, scratch }
  })
}

const digest = (values: Float32Array | Float64Array | Uint32Array) =>
  bakeDigest(new Uint8Array(values.buffer, values.byteOffset, values.byteLength))

export function clearance(body: BodyMesh, checks?: Poses, signed = false) {
  const tests = checks ?? checkPoses(body.rig)
  const key = bakeDigest(
    JSON.stringify([
      body.rig.joints,
      digest(body.positions),
      digest(Uint32Array.from(body.indices)),
      digest(Uint32Array.from(body.joints)),
      digest(Float64Array.from(body.weights)),
      tests.map(({ rotations }) => digest(rotations)),
    ]),
  )
  const cached = grids.get(key) ?? obstacles(body, tests)
  grids.delete(key)
  grids.set(key, cached)
  // A raised thigh can overlap the belly. Count both volumes under a waist band.
  const poses = signed
    ? cached.map((pose) => ({ ...pose, inside: (world: Vector3D) => pose.inside(world, true) }))
    : cached
  if (grids.size > 4) grids.delete(grids.keys().next().value!)
  function settleMesh(mesh: Mesh, mode: 'full' | 'contour' | 'chords' | 'vertices' = 'full', pad = 0.0015) {
    const { positions, normals, indices } = mesh
    if (!poses.length) return
    const chordsOnly = mode === 'chords'
    const count = positions.length / 3
    const initial = positions.slice()
    const valid = guard(indices, count, (i) => point(positions, i))
    const upright = guard(
      indices,
      count,
      (i) => point(positions, i),
      (i) => point(initial, i),
    )
    const settle = vertexSolver(body, mesh, poses, pad)
    const links = Array.from({ length: count }, () => new Set<number>())
    for (let i = 0; i < indices.length; i++) {
      const a = indices[i]!,
        b = indices[i % 3 === 2 ? i - 2 : i + 1]!
      links[a]!.add(b)
      links[b]!.add(a)
    }
    if (!chordsOnly) for (let i = 0; i < count; i++) settle(i)
    if (mode === 'vertices') {
      untangle()
      return
    }
    const vertices = Array.from({ length: count }, () => ({ x: 0, y: 0, z: 0 }))
    const updated = new Uint8Array(count)
    const raised = Array.from({ length: 3 }, () => ({ x: 0, y: 0, z: 0 }))
    const sample = { x: 0, y: 0, z: 0 }
    function midpoint(a: Vector3D, b: Vector3D) {
      sample.x = (a.x + b.x) * 0.5
      sample.y = (a.y + b.y) * 0.5
      sample.z = (a.z + b.z) * 0.5
      return sample
    }
    function interior(a: Vector3D, b: Vector3D, c: Vector3D, weight = 1) {
      const scale = 1 / (2 + weight)
      sample.x = (a.x + b.x + c.x * weight) * scale
      sample.y = (a.y + b.y + c.y * weight) * scale
      sample.z = (a.z + b.z + c.z * weight) * scale
      return sample
    }
    const corners = new Set<number>()
    const moved = new Set<number>()
    let dirty: Set<number> | undefined
    const pending = indices.slice()
    for (let pass = 0; pass < 12; pass++) {
      if (dirty) {
        let end = 0
        for (let i = 0; i < indices.length; i += 3) {
          const a = indices[i]!,
            b = indices[i + 1]!,
            c = indices[i + 2]!
          if (dirty.has(a) || dirty.has(b) || dirty.has(c)) {
            pending[end++] = a
            pending[end++] = b
            pending[end++] = c
          }
        }
        pending.length = end
        if (!end) break
      }
      corners.clear()
      for (const obstacle of poses) {
        const { inside, transform, joint } = obstacle
        const active = new Uint8Array(count)
        if (joint >= 0) {
          let any = false
          for (let k = 0; k < mesh.weights.length; k++) {
            if (mesh.weights[k] && mesh.joints[k] === joint) {
              active[k >> 2] = 1
              any = true
            }
          }
          if (!any) continue
        }
        updated.fill(0)
        function vertex(i: number) {
          const position = vertices[i]!
          if (updated[i]) return position
          updated[i] = 1
          position.x = positions[3 * i]!
          position.y = positions[3 * i + 1]!
          position.z = positions[3 * i + 2]!
          return posed(position, mesh, i, transform, position)
        }
        function front(i: number, position: Vector3D) {
          position.x = positions[3 * i]! + normals[3 * i]! * 0.01
          position.y = positions[3 * i + 1]! + normals[3 * i + 1]! * 0.01
          position.z = positions[3 * i + 2]! + normals[3 * i + 2]! * 0.01
          return posed(position, mesh, i, transform, position)
        }
        for (let k = 0; k < pending.length; k += 3) {
          const a = pending[k]!,
            b = pending[k + 1]!,
            c = pending[k + 2]!
          if (joint >= 0 && !(active[a] || active[b] || active[c])) continue
          if (corners.has(a) && corners.has(b) && corners.has(c)) continue
          const x = vertex(a),
            y = vertex(b),
            z = vertex(c)
          if (
            inside(interior(x, y, z)) ||
            inside(midpoint(x, y)) ||
            inside(midpoint(y, z)) ||
            inside(midpoint(z, x)) ||
            inside(interior(x, y, z, 2)) ||
            inside(interior(y, z, x, 2)) ||
            inside(interior(z, x, y, 2))
          ) {
            if (chordsOnly) {
              // At a folded hinge the nearest exit can be into the crease.
              // A normal offset there inverts the adjoining triangles.
              if ([a, b, c].some((i) => mesh.weights[i * 4]! < 0.999 || mesh.joints[i * 4] !== mesh.joints[a * 4]))
                continue
              if (inside(interior(front(a, raised[0]!), front(b, raised[1]!), front(c, raised[2]!)))) continue
            }
            corners.add(a)
            corners.add(b)
            corners.add(c)
          }
        }
      }
      if (!corners.size) break
      dirty = new Set<number>()
      for (const i of corners) {
        // A fitted contour starts on the support. Let it search farther before
        // the final vertex solve. Preserve the allowance of already draped cloth.
        const step = mode === 'contour' && pass > 0 ? 0.0025 : 0.002
        const p = add3D(point(positions, i), scale3D(point(normals, i), step))
        if (mode !== 'contour' && length3D(subtract3D(p, point(initial, i))) > 0.017) continue
        if (!valid(i, p)) continue
        dirty.add(i)
        moved.add(i)
        positions.set([p.x, p.y, p.z], 3 * i)
      }
    }
    if (!chordsOnly) {
      for (const vertex of moved) settle(vertex)
      const solved = positions.slice()
      const offsets = positions.map((v, i) => v - initial[i]!)
      for (const [i, neighbors] of links.entries()) {
        if (!neighbors.size || !length3D(point(offsets, i))) continue
        let sum = { x: 0, y: 0, z: 0 }
        for (const other of neighbors) sum = add3D(sum, point(offsets, other))
        if (!sum.x && !sum.y && !sum.z && !moved.has(i)) continue
        const avg = scale3D(sum, 0.5 / neighbors.size)
        const p = add3D(point(initial, i), add3D(avg, scale3D(point(offsets, i), 0.5)))
        if (!valid(i, p)) continue
        positions.set([p.x, p.y, p.z], 3 * i)
        const originalJoints = mesh.joints.slice(4 * i, 4 * i + 4)
        const originalWeights = mesh.weights.slice(4 * i, 4 * i + 4)
        settle(i)
        const origin = point(initial, i)
        if (
          length3D(subtract3D(point(positions, i), origin)) >
          length3D(subtract3D(point(solved, i), origin)) + 0.003
        ) {
          positions.set(solved.subarray(i * 3, i * 3 + 3), i * 3)
          mesh.joints.splice(i * 4, 4, ...originalJoints)
          mesh.weights.splice(i * 4, 4, ...originalWeights)
        }
      }
    }
    if (!chordsOnly)
      for (let i = 0; i < count; i++) {
        const distance = length3D(subtract3D(point(positions, i), point(initial, i)))
        if (distance <= 0.017) continue
        const old = point(positions, i)
        const joints = mesh.joints.slice(i * 4, i * 4 + 4)
        const weights = mesh.weights.slice(i * 4, i * 4 + 4)
        positions.set(initial.subarray(i * 3, i * 3 + 3), i * 3)
        settle(i, distance > 0.019)
        if (length3D(subtract3D(point(positions, i), point(initial, i))) > distance) {
          positions.set([old.x, old.y, old.z], i * 3)
          mesh.joints.splice(i * 4, 4, ...joints)
          mesh.weights.splice(i * 4, 4, ...weights)
        }
      }
    function untangle() {
      for (let i = 0; i < count; i++) {
        if (upright(i, point(positions, i))) continue
        const start = point(initial, i),
          normal = point(normals, i)
        search: for (let mm = 0; mm <= 17; mm++) {
          for (const axis of [normal, ...unitSphere]) {
            if (axis.x * normal.x + axis.y * normal.y + axis.z * normal.z < 0) continue
            const next = add3D(start, scale3D(axis, Math.min(0.016999, mm / 1000)))
            if (!upright(i, next) || !clearVertex(poses, mesh, i, next)) continue
            positions.set([next.x, next.y, next.z], 3 * i)
            break search
          }
        }
      }
    }
    if (!chordsOnly) untangle()
  }
  return Object.assign(settleMesh, { poses })
}
