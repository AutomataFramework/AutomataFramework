import { checkPoses } from '@automataframework/3d/bake'
import { add3D, scale3D, length3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { shapeFace } from '../body/face.ts'
import { posed, poseMatrices } from '../garment-support/support.ts'
import { point, vertexSolver, type Mesh } from '../garment-support/clearance.ts'
import { guard } from './guard.ts'
type BodyMesh = ReturnType<typeof shapeFace>
const cell = (value: number) => Math.floor(value * 100)

// Project along three nonparallel lines. A closed surface contributes an odd
// number of hits on each side of an interior point. Open seams can lose one hit.
function crossing(vertices: Vector3D[], indices: number[], slope: number) {
  const xs = vertices.map(({ x, z }) => x + slope * z)
  const columns = xs.map(cell)
  const left = Math.min(...columns),
    width = Math.max(...columns) - left + 1
  const ys = vertices.map(({ y }) => cell(y))
  const bottom = Math.min(...ys),
    height = Math.max(...ys) - bottom + 1
  const starts = new Uint32Array(width * height + 1)
  function scan(entries?: Uint32Array) {
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i]!,
        b = indices[i + 1]!,
        c = indices[i + 2]!
      const low = Math.min(columns[a]!, columns[b]!, columns[c]!) - left
      const high = Math.max(columns[a]!, columns[b]!, columns[c]!) - left
      const top = Math.max(ys[a]!, ys[b]!, ys[c]!)
      for (let y = Math.min(ys[a]!, ys[b]!, ys[c]!); y <= top; y++) {
        const row = (y - bottom) * width
        for (let j = row + low; j <= row + high; j++) {
          if (entries) entries[--starts[j]!] = i
          else starts[j]!++
        }
      }
    }
  }
  scan()
  for (let i = 1; i < starts.length; i++) starts[i]! += starts[i - 1]!
  const entries = new Uint32Array(starts.at(-1)!)
  scan(entries)
  return (p: Vector3D) => {
    const x = p.x + slope * p.z
    const col = Math.floor(x * 100) - left,
      row = Math.floor(p.y * 100) - bottom
    if (col < 0 || col >= width || row < 0 || row >= height) return 0
    const bin = row * width + col
    let ahead = 0,
      behind = 0
    for (let j = starts[bin]!; j < starts[bin + 1]!; j++) {
      const i = entries[j]!
      const first = indices[i]!,
        second = indices[i + 1]!,
        third = indices[i + 2]!
      const a = vertices[first]!,
        b = vertices[second]!,
        c = vertices[third]!
      if ((p.y < a.y && p.y < b.y && p.y < c.y) || (p.y > a.y && p.y > b.y && p.y > c.y)) continue
      const ax = xs[first]!,
        dx = xs[second]! - ax,
        ex = xs[third]! - ax,
        dy = b.y - a.y,
        ey = c.y - a.y
      const det = dx * ey - dy * ex
      if (!det) continue
      const u = ((x - ax) * ey - (p.y - a.y) * ex) / det
      if (u < 0 || u > 1) continue
      const v = ((p.y - a.y) * dx - (x - ax) * dy) / det
      if (v < 0 || u + v > 1) continue
      const z = a.z + u * (b.z - a.z) + v * (c.z - a.z)
      if (z > p.z) ahead ^= 1
      if (z < p.z) behind ^= 1
    }
    return ahead + behind
  }
}

type Poses = ReturnType<typeof checkPoses>
const grids = new WeakMap<BodyMesh, WeakMap<object, ReturnType<typeof obstacles>>>()
function obstacles(body: BodyMesh, checks: Poses) {
  return poseMatrices(body, checks).map((transform, index) => {
    const joint = checks[index]!.rotations.findIndex((value, i) => value !== checks[0]!.rotations[i]) >> 2
    const vertices = Array.from({ length: body.positions.length / 3 }, (_, i) =>
      posed(point(body.positions, i), body, i, transform),
    )
    const front = crossing(vertices, body.indices, 0),
      left = crossing(vertices, body.indices, 1.5),
      right = crossing(vertices, body.indices, -1.5)
    function inside(world: Vector3D) {
      const votes = front(world) + left(world)
      return votes >= 2 && votes + right(world) > 3
    }
    return { inside, transform, joint }
  })
}

export function clearance(body: BodyMesh, checks?: Poses) {
  let cached = grids.get(body)
  if (!cached) grids.set(body, (cached = new WeakMap()))
  const key = checks ?? body
  const poses = cached.get(key) ?? obstacles(body, checks ?? checkPoses(body.rig))
  cached.set(key, poses)
  return (
    mesh: Mesh,
    mode: 'full' | 'contour' | 'chords' | 'vertices' = 'full',
    inner?: (matrices: number[][]) => void,
  ) => {
    const { positions, normals, indices } = mesh
    if (!poses.length) return
    const chordsOnly = mode === 'chords'
    const count = positions.length / 3
    const initial = positions.slice()
    const valid = guard(indices, count, (i) => point(positions, i))
    const settle = vertexSolver(body, mesh, poses)
    const links = Array.from({ length: count }, () => new Set<number>())
    for (let i = 0; i < indices.length; i++) {
      const a = indices[i]!,
        b = indices[i % 3 === 2 ? i - 2 : i + 1]!
      links[a]!.add(b)
      links[b]!.add(a)
    }
    if (!chordsOnly) for (let i = 0; i < count; i++) settle(i)
    if (mode === 'vertices') return
    const corners = new Set<number>()
    const moved = new Set<number>()
    let dirty: Set<number> | undefined
    for (let pass = 0; pass < 12; pass++) {
      corners.clear()
      for (const { inside, transform, joint } of poses) {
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
        const vertices: Vector3D[] = []
        const vertex = (i: number) => (vertices[i] ??= posed(point(positions, i), mesh, i, transform))
        for (let k = 0; k < indices.length; k += 3) {
          const a = indices[k]!,
            b = indices[k + 1]!,
            c = indices[k + 2]!
          if (dirty && !dirty.has(a) && !dirty.has(b) && !dirty.has(c)) continue
          if (joint >= 0 && !(active[a] || active[b] || active[c])) continue
          const x = vertex(a),
            y = vertex(b),
            z = vertex(c)
          if (
            inside(scale3D(add3D(add3D(x, y), z), 1 / 3)) ||
            inside(scale3D(add3D(x, y), 0.5)) ||
            inside(scale3D(add3D(y, z), 0.5)) ||
            inside(scale3D(add3D(z, x), 0.5)) ||
            inside(scale3D(add3D(add3D(x, y), scale3D(z, 2)), 0.25)) ||
            inside(scale3D(add3D(add3D(y, z), scale3D(x, 2)), 0.25)) ||
            inside(scale3D(add3D(add3D(z, x), scale3D(y, 2)), 0.25))
          ) {
            if (chordsOnly) {
              // At a folded hinge the nearest exit can be into the crease.
              // A normal offset there inverts the adjoining triangles.
              if ([a, b, c].some((i) => mesh.weights[i * 4]! < 0.999 || mesh.joints[i * 4] !== mesh.joints[a * 4]))
                continue
              const front = (i: number) =>
                posed(add3D(point(positions, i), scale3D(point(normals, i), 0.01)), mesh, i, transform)
              if (inside(scale3D(add3D(add3D(front(a), front(b)), front(c)), 1 / 3))) continue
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
    inner?.(poses.map((pose) => pose.transform))
  }
}
