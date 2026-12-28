import { checkPoses } from '@automataframework/3d/bake'
import { add3D, scale3D, normalize3D, type Vector3D } from '@automataframework/core'
import type { shapeFace } from '../body/face.ts'
import { posed, poseMatrices } from './support.ts'

type BodyMesh = ReturnType<typeof shapeFace>
type Mesh = Pick<BodyMesh, 'positions' | 'joints' | 'weights' | 'normals'>
const point = (values: Float32Array, vertex: number) => ({
  x: values[vertex * 3]!,
  y: values[vertex * 3 + 1]!,
  z: values[vertex * 3 + 2]!,
})
const cell = (value: number) => Math.floor(value * 40)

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

const directions = [-1, 0, 1].flatMap((x) =>
  [-1, 0, 1].flatMap((y) => [-1, 0, 1].flatMap((z) => (x || y || z ? [normalize3D({ x, y, z })] : []))),
)

export function clearance(body: BodyMesh) {
  const poses = poseMatrices(body, checkPoses(body.rig)).map((transform) => {
    const vertices = Array.from({ length: body.positions.length / 3 }, (_, i) =>
      posed(point(body.positions, i), body, i, transform),
    )
    const front = crossing(vertices, body.indices, 0),
      left = crossing(vertices, body.indices, 1.5),
      right = crossing(vertices, body.indices, -1.5)
    return (p: Vector3D, mesh: Mesh, i: number) => {
      const world = posed(p, mesh, i, transform)
      const votes = front(world) + left(world)
      return votes >= 2 && votes + right(world) > 3
    }
  })
  return (mesh: Mesh) => {
    for (let i = 0; i < mesh.positions.length / 3; i++) {
      const start = point(mesh.positions, i)
      // Try the last obstructing pose first while looking for a nearby free point.
      let obstacle = 0
      function clear(p: Vector3D) {
        for (let j = 0; j < poses.length; j++) {
          const index = (obstacle + j) % poses.length
          if (poses[index]!(p, mesh, i)) {
            obstacle = index
            return false
          }
        }
        return true
      }
      if (clear(start)) continue
      const normal = point(mesh.normals, i)
      let found = false
      for (let radius = 0.001; radius < 1 && !found; radius *= 1.6) {
        for (const direction of [normal, ...directions]) {
          const next = add3D(start, scale3D(direction, radius))
          const candidate = { x: Math.fround(next.x), y: Math.fround(next.y), z: Math.fround(next.z) }
          if (!clear(candidate)) continue
          mesh.positions.set([candidate.x, candidate.y, candidate.z], i * 3)
          found = true
          break
        }
      }
      if (!found) throw Error('Cannot clear the body at garment vertex ' + i + '.')
    }
  }
}
