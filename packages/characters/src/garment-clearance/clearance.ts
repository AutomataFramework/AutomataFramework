import { bakeDigest, checkPoses, digestValues } from '@automataframework/3d/bake'
import { add3D, scale3D, length3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { shapeFace } from '../body/face.ts'
import { obstacles } from './probe.ts'
import { posed } from '../garment-support/support.ts'
import { point, vertexSolver, unitSphere, clearVertex, type Mesh } from '../garment-support/clearance.ts'
import { guard } from './guard.ts'
type BodyMesh = ReturnType<typeof shapeFace>
type Poses = ReturnType<typeof checkPoses>
const grids = new Map<string, ReturnType<typeof obstacles>>()
export function clearanceKey(body: BodyMesh, tests: Poses) {
  return bakeDigest(
    JSON.stringify([
      body.rig.joints,
      digestValues(body.positions),
      digestValues(Uint32Array.from(body.indices)),
      digestValues(Uint32Array.from(body.joints)),
      digestValues(Float64Array.from(body.weights)),
      tests.map(({ rotations }) => digestValues(rotations)),
    ]),
  )
}
export function clearance(body: BodyMesh, checks?: Poses, signed = false) {
  const tests = checks ?? checkPoses(body.rig)
  const key = clearanceKey(body, tests)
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
