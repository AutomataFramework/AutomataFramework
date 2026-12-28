import { checkPoses } from '@automataframework/3d/bake'
import {
  add3D,
  scale3D,
  normalize3D,
  cross,
  cosine,
  sine,
  length3D,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import type { shapeFace } from '../body/face.ts'
import { posed, poseMatrices } from './support.ts'

type BodyMesh = ReturnType<typeof shapeFace>
type Mesh = Pick<BodyMesh, 'positions' | 'joints' | 'weights' | 'normals' | 'indices'>
const point = (values: Float32Array, vertex: number) => ({
  x: values[vertex * 3]!,
  y: values[vertex * 3 + 1]!,
  z: values[vertex * 3 + 2]!,
})
const cell = (value: number) => Math.floor(value * 100)

// Project along three nonparallel lines. A closed surface contributes an odd
// number of hits on each side of an interior point. Open seams can lose one hit.
function crossing(vertices: Vector3D[], indices: number[], slope: number) {
  const xs = vertices.map(({ x, z }) => x + slope * z)
  const left = cell(Math.min(...xs)),
    width = cell(Math.max(...xs)) - left + 1
  const ys = vertices.map(({ y }) => cell(y))
  const bottom = Math.min(...ys),
    height = Math.max(...ys) - bottom + 1
  const starts = new Uint32Array(width * height + 1)
  function scan(entries?: Uint32Array) {
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i]!,
        b = indices[i + 1]!,
        c = indices[i + 2]!
      const low = cell(Math.min(xs[a]!, xs[b]!, xs[c]!)) - left
      const high = cell(Math.max(xs[a]!, xs[b]!, xs[c]!)) - left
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
    const col = cell(x) - left,
      row = cell(p.y) - bottom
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
const coarse = [0.0625, 0.125, 0.25, 0.5, 0.75, 1, 0.375, 0.625, 0.875, 0.03125]
const fine = [...coarse, 0.02, 0.05, 0.09, 0.15, 0.18, 0.21]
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
  return (mesh: Mesh, mode: 'full' | 'chords' | 'vertices' = 'full', inner?: (matrices: number[][]) => void) => {
    const { positions, normals, indices } = mesh
    if (!poses.length) return
    const chordsOnly = mode === 'chords'
    const count = positions.length / 3
    const initial = positions.slice()
    const original = mesh.joints.slice()
    const shares = mesh.weights.slice()
    const links = Array.from({ length: count }, () => new Set<number>())
    for (let i = 0; i < indices.length; i++) {
      const a = indices[i]!,
        b = indices[i % 3 === 2 ? i - 2 : i + 1]!
      links[a]!.add(b)
      links[b]!.add(a)
    }
    // Adjacent vertices often hit the same pair of poses. Keep the most
    // recent blockers at the front without reordering the shared grids.
    const order = poses.slice()
    const directions = Array.from({ length: 48 }, (_, j) => {
      const y = (j + 0.5) / 24 - 1,
        turn = j * 2.399963229728653,
        r = Math.sqrt(1 - y * y)
      return { x: r * cosine(turn), y, z: r * sine(turn) }
    })
    function settle(i: number, retry = false) {
      const start = point(positions, i)
      function clear(p: Vector3D) {
        for (let j = 0; j < order.length; j++) {
          const obstacle = order[j]!
          if (obstacle.inside(posed(p, mesh, i, obstacle.transform))) {
            if (j) {
              order.copyWithin(1, 0, j)
              order[0] = obstacle
            }
            return false
          }
        }
        return true
      }
      if (clear(start)) return false
      const normal = point(normals, i)
      const offset = (direction: Vector3D, t: number) => {
        const next = add3D(start, scale3D(direction, t))
        return { x: Math.fround(next.x), y: Math.fround(next.y), z: Math.fround(next.z) }
      }
      let best = Infinity,
        axis = normal
      function search(direction: Vector3D, step: number) {
        for (let t = step; t < best && t < 0.14; t += step) {
          if (!clear(offset(direction, t))) continue
          // Bisect against the limiting pose first. Check the candidate against
          // every pose before accepting it, since a second limb may be closer.
          const limit = order[0]!
          function refine(all: boolean) {
            let low = t - step,
              high = t
            for (let j = 0; j < 7; j++) {
              const mid = (low + high) / 2
              const candidate = offset(direction, mid)
              if (all ? clear(candidate) : !limit.inside(posed(candidate, mesh, i, limit.transform))) high = mid
              else low = mid
            }
            return high
          }
          const near = refine(false)
          best = near === t || clear(offset(direction, near)) ? near : refine(true)
          axis = direction
          return
        }
      }
      // Refine the first free distance along the normal before considering
      // the outward hemisphere. The golden angle avoids preferred world axes.
      search(normal, 0.003)
      if (best > 0.01) {
        const pole = length3D(normal) > 0 ? normal : { x: 0, y: 1, z: 0 }
        const u = normalize3D(cross(pole, Math.abs(pole.y) < 0.8 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 }))
        const v = cross(pole, u)
        for (let j = 1; j <= 36; j++) {
          const along = 1 - j / 36
          const turn = j * 2.399963229728653
          const tangent = add3D(scale3D(u, cosine(turn)), scale3D(v, sine(turn)))
          search(add3D(scale3D(pole, along), scale3D(tangent, Math.sqrt(1 - along * along))), 0.005)
        }
      }
      // At a hinge, following one of the existing bones more closely can
      // avoid moving the garment several centimetres in the bind pose.
      if (best > 0.015) {
        const prior = shares.slice(4 * i, 4 * i + 4)
        const bones = original.slice(4 * i, 4 * i + 4)
        let chosen = mesh.weights.slice(4 * i, 4 * i + 4),
          binding = mesh.joints.slice(4 * i, 4 * i + 4)
        const slots = [0, 1, 2, 3].filter((slot) => prior[slot])
        const candidates = slots.map((slot) => bones[slot]!)
        const parent = body.rig.joints[bones[0]!]!.parent
        const add = (joint: number) => {
          if (joint >= 0 && !candidates.includes(joint)) candidates.push(joint)
        }
        add(parent)
        for (const obstacle of poses) {
          if (obstacle.joint >= 0 && obstacle.inside(posed(start, mesh, i, obstacle.transform))) {
            add(obstacle.joint)
          }
        }
        const crowded = retry && best > 0.019
        const added = candidates.filter((joint) => !slots.some((slot) => bones[slot] === joint) && joint !== parent)
        function tryBinding(joints: number[], weights: number[], refine: boolean) {
          for (let k = 0; k < 4; k++) {
            mesh.joints[4 * i + k] = joints[k] ?? 0
            mesh.weights[4 * i + k] = weights[k] ?? 0
          }
          const current = best
          if (clear(start)) best = 0
          else {
            search(normal, 0.004)
            if (refine) search(axis, 0.004)
            if (best > 0.016)
              for (const dir of directions) {
                if (!clear(offset(dir, 0.016))) continue
                search(dir, 0.008)
                break
              }
          }
          if (current > best) {
            chosen = mesh.weights.slice(4 * i, 4 * i + 4)
            binding = mesh.joints.slice(4 * i, 4 * i + 4)
          }
        }
        // Opposite limbs can block the same point in different poses.
        if (added.length === 2) {
          const main = slots.slice(0, 2)
          const pair = main.map((k) => bones[k]!).concat(added)
          const sum = main.reduce((total, k) => total + prior[k]!, 0)
          for (const fraction of [0.03125, 0.0625, 0.09375, 0.125]) {
            const blend = main.map((k) => (prior[k]! * (1 - 2 * fraction)) / sum).concat(fraction, fraction)
            tryBinding(pair, blend, false)
          }
        }
        for (const bone of candidates) {
          const pivot = body.rig.joints[bone]!.bind
          const distance = length3D(subtract3D(start, { x: pivot[12]!, y: pivot[13]!, z: pivot[14]! }))
          const joints = bones.slice()
          const slot = slots.find((k) => bones[k] === bone) ?? prior.indexOf(Math.min(...prior))
          joints[slot] = bone
          const originalBone = slots.some((index) => bones[index] === bone)
          const limit = distance > 0.25 ? (crowded ? 0.25 : 0.125) : 0.75
          for (const fraction of crowded ? fine : coarse) {
            if (!originalBone && fraction > limit) continue
            const weights = prior.map((w, j) => w * (1 - fraction) + (j === slot ? fraction : 0))
            tryBinding(joints, weights, true)
            if (!best) break
          }
          if (!best) break
        }
        for (let k = 0; k < 4; k++) {
          mesh.weights[4 * i + k] = chosen[k]!
          mesh.joints[4 * i + k] = binding[k]!
        }
      }
      if (!Number.isFinite(best)) throw Error('Cannot clear the body at garment vertex ' + i + '.')
      const p = offset(axis, best)
      positions.set([p.x, p.y, p.z], 3 * i)
      return true
    }
    if (!chordsOnly) for (let i = 0; i < count; i++) settle(i)
    if (mode === 'vertices') return
    const corners = new Set<number>()
    const moved = new Set<number>()
    for (let pass = 0; pass < 5; pass++) {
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
          if (joint >= 0 && !(active[a] || active[b] || active[c])) continue
          const x = vertex(a),
            y = vertex(b),
            z = vertex(c)
          if (
            inside(scale3D(add3D(add3D(x, y), z), 1 / 3)) ||
            inside(scale3D(add3D(x, y), 0.5)) ||
            inside(scale3D(add3D(y, z), 0.5)) ||
            inside(scale3D(add3D(z, x), 0.5))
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
      for (const i of corners) {
        moved.add(i)
        const p = add3D(point(positions, i), scale3D(point(normals, i), 0.002))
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
