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
const grids = new WeakMap<BodyMesh, WeakMap<object, ReturnType<typeof obstacles>>>()
function obstacles(body: BodyMesh, checks: Poses) {
  return poseMatrices(body, checks).map((transform) => {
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
    return { inside, transform }
  })
}

export function clearance(body: BodyMesh, checks?: Poses) {
  let cached = grids.get(body)
  if (!cached) grids.set(body, (cached = new WeakMap()))
  const key = checks ?? body
  const poses = cached.get(key) ?? obstacles(body, checks ?? checkPoses(body.rig))
  cached.set(key, poses)
  return (mesh: Mesh) => {
    const { positions, normals, indices } = mesh
    if (!poses.length) return
    const count = positions.length / 3
    const initial = positions.slice()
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
    function settle(i: number) {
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
      if (best > 0.025) {
        const prior = mesh.weights.slice(4 * i, 4 * i + 4)
        let chosen = prior
        for (const slot of [0, 1, 2, 3]) {
          if (!prior[slot]) continue
          for (const fraction of [0.25, 0.5, 0.75, 1]) {
            const weights = prior.map((w, j) => w * (1 - fraction) + (j === slot ? fraction : 0))
            for (let k = 0; k < 4; k++) mesh.weights[4 * i + k] = weights[k]!
            const current = best
            if (clear(start)) best = 0
            else {
              search(normal, 0.004)
              search(axis, 0.004)
            }
            if (current > best) chosen = weights
            if (!best) break
          }
          if (!best) break
        }
        for (let k = 0; k < 4; k++) mesh.weights[4 * i + k] = chosen[k]!
      }
      if (!Number.isFinite(best)) throw Error('Cannot clear the body at garment vertex ' + i + '.')
      const p = offset(axis, best)
      positions.set([p.x, p.y, p.z], 3 * i)
      return true
    }
    for (let i = 0; i < count; i++) settle(i)
    const corners = new Set<number>()
    const moved = new Set<number>()
    for (let pass = 0; pass < 5; pass++) {
      corners.clear()
      for (let k = 0; k < indices.length; k += 3) {
        const a = indices[k]!,
          b = indices[k + 1]!,
          c = indices[k + 2]!
        const x = point(positions, a),
          y = point(positions, b),
          z = point(positions, c)
        const { inside } = poses[0]!
        if (
          inside(scale3D(add3D(add3D(x, y), z), 1 / 3)) ||
          inside(scale3D(add3D(x, y), 0.5)) ||
          inside(scale3D(add3D(y, z), 0.5)) ||
          inside(scale3D(add3D(z, x), 0.5))
        ) {
          corners.add(a)
          corners.add(b)
          corners.add(c)
        }
      }
      if (!corners.size) break
      for (const i of corners) {
        moved.add(i)
        const p = add3D(point(positions, i), scale3D(point(normals, i), 0.002))
        positions.set([p.x, p.y, p.z], 3 * i)
      }
    }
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
      const originalWeights = mesh.weights.slice(4 * i, 4 * i + 4)
      settle(i)
      const origin = point(initial, i)
      if (length3D(subtract3D(point(positions, i), origin)) > length3D(subtract3D(point(solved, i), origin)) + 0.003) {
        positions.set(solved.subarray(i * 3, i * 3 + 3), i * 3)
        for (let k = 0; k < 4; k++) mesh.weights[4 * i + k] = originalWeights[k]!
      }
    }
  }
}
