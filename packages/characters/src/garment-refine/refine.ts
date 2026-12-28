import { add3D, scale3D, normalize3D, cross, dot, sine, cosine, type Vector3D } from '@automataframework/core'
import { posed } from '../garment-support/support.ts'
import { clearVertex, unitSphere, type Obstacle } from '../garment-support/clearance.ts'

type Panel = { positions: number[]; normals: number[]; indices: number[]; joints: number[]; weights: number[] }
const point = (values: number[], i: number) => ({ x: values[3 * i]!, y: values[3 * i + 1]!, z: values[3 * i + 2]! })
const half = (a: Vector3D, b: Vector3D) => scale3D(add3D(a, b), 0.5)
function binding(mesh: Panel, i: number) {
  return { joints: mesh.joints.slice(4 * i, 4 * i + 4), weights: mesh.weights.slice(4 * i, 4 * i + 4) }
}
type Binding = ReturnType<typeof binding>
export function blendTwo(a: Binding, b: Binding, alpha = 0.5) {
  const sums = new Map<number, number>()
  for (const skin of [a, b])
    for (let i = 0; i < skin.joints.length; i++) {
      const joint = skin.joints[i]!
      sums.set(joint, (sums.get(joint) ?? 0) + skin.weights[i]! * (skin === a ? 1 - alpha : alpha))
    }
  const top = [...sums].toSorted((left, right) => right[1] - left[1] || left[0] - right[0]).slice(0, 4)
  const sum = top.reduce((s, [, w]) => s + w, 0)
  while (top.length < 4) top.push([0, 0])
  return { joints: top.map(([j]) => j), weights: top.map(([, w]) => w / sum) }
}

function solveMid(mesh: Panel, a: number, b: number, poses: Obstacle[], pad: number, preserveClear: boolean) {
  const start = half(point(mesh.positions, a), point(mesh.positions, b))
  const normal = normalize3D(half(point(mesh.normals, a), point(mesh.normals, b)))
  const first = binding(mesh, a),
    second = binding(mesh, b)
  const bindings = [blendTwo(first, second), first, second]
  const u = normalize3D(cross(normal, Math.abs(normal.y) < 0.8 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 }))
  const v = cross(normal, u)
  const ring = [normal]
  for (let i = 0; i < 8; i++) {
    const turn = (i * Math.PI) / 4
    ring.push(normalize3D(add3D(normal, add3D(scale3D(u, cosine(turn)), scale3D(v, sine(turn))))))
  }
  const hemisphere = unitSphere.filter((axis) => dot(axis, normal) >= 0)
  for (const skin of bindings)
    for (const directions of [ring, hemisphere]) {
      for (let mm = directions === ring ? 0 : 2; mm <= 16; mm += 2)
        for (const direction of mm ? directions : [normal]) {
          const at = (distance: number) => {
            const p = add3D(start, scale3D(direction, distance))
            return { x: Math.fround(p.x), y: Math.fround(p.y), z: Math.fround(p.z) }
          }
          const p = at(mm / 1000)
          const clearAt = (next: Vector3D) => clearVertex(poses, skin, 0, next, true)
          if (!clearAt(p)) continue
          if (!mm && preserveClear) return { p, normal, ...skin }
          const padded = at(mm / 1000 + pad)
          return { p: mm / 1000 + pad <= 0.017 && clearAt(padded) ? padded : p, normal, ...skin }
        }
    }
  return null
}

function penetrates(a: Vector3D, b: Vector3D, c: Vector3D, { inside }: Obstacle, thorough: boolean) {
  const ab = half(a, b),
    bc = half(b, c),
    ca = half(c, a)
  return (
    inside(scale3D(add3D(add3D(a, b), c), 1 / 3)) ||
    inside(ab) ||
    inside(bc) ||
    inside(ca) ||
    (thorough && (inside(half(ab, c)) || inside(half(bc, a)) || inside(half(ca, b))))
  )
}

// Mark the long edges of a penetrating triangle. Its neighbours consume the same
// midpoint even if only one or two of their edges are marked.
export function refineChords(
  mesh: Panel,
  poses: Obstacle[],
  remap: number[],
  rounds: number,
  minimumY = -Infinity,
  { minEdge = 0, pad = 0.0015, preserveClear = false } = {},
) {
  const extraUVs: [number, number][] = []
  const { positions, normals, joints, weights } = mesh
  const canonical = remap.slice()
  const order = poses.slice()
  for (let round = 0; round < rounds; round++) {
    const indices = mesh.indices
    const stride = positions.length / 3
    const key = (a: number, b: number) => Math.min(a, b) * stride + Math.max(a, b)
    const edge = (a: number, b: number) => key(canonical[a]!, canonical[b]!)
    const marked = new Set<number>()
    const touched = new Uint8Array(indices.length / 3)
    for (const obstacle of poses) {
      const active = new Uint8Array(stride)
      const points: Vector3D[] = []
      for (let i = 0; i < stride; i++) {
        if (i >= remap.length && i < stride - extraUVs.length) continue
        const p = point(positions, i)
        if (p.y < minimumY) continue
        if (obstacle.joint < 0 || (rounds > 2 && obstacle.box(p))) active[i] = 1
        else
          for (let k = i * 4; k < i * 4 + 4; k++)
            if (mesh.weights[k] && mesh.joints[k] === obstacle.joint) active[i] = 1
      }
      if (!active.includes(1)) continue
      const vertex = (i: number) => (points[i] ??= posed(point(positions, i), mesh, i, obstacle.transform))
      for (let k = 0; k < indices.length; k += 3) {
        const a = indices[k]!,
          b = indices[k + 1]!,
          c = indices[k + 2]!
        if (
          touched[k / 3] ||
          (round > 1 && a < remap.length && b < remap.length && c < remap.length) ||
          !(active[a] || active[b] || active[c])
        )
          continue
        if (!penetrates(vertex(a), vertex(b), vertex(c), obstacle, round > 0)) continue
        touched[k / 3] = 1
        for (const [start, end] of [
          [a, b],
          [b, c],
          [c, a],
        ] as const) {
          if (
            !minEdge ||
            [0, 1, 2].reduce(
              (sum, axis) => sum + (positions[3 * start + axis]! - positions[3 * end + axis]!) ** 2,
              0,
            ) >=
              minEdge ** 2
          )
            marked.add(edge(start, end))
        }
      }
    }
    if (!marked.size) break
    const midpoints = new Map<number, number>()
    const solved = new Map<number, number>()
    function split(a: number, b: number) {
      const id = edge(a, b)
      if (!marked.has(id)) return -1
      const pair = key(a, b)
      const found = midpoints.get(pair)
      if (found !== undefined) return found
      const index = positions.length / 3
      const other = solved.get(id)
      if (other === undefined) {
        const mid = solveMid(mesh, a, b, order, pad, preserveClear)
        if (!mid) {
          marked.delete(id)
          return -1
        }
        positions.push(mid.p.x, mid.p.y, mid.p.z)
        normals.push(mid.normal.x, mid.normal.y, mid.normal.z)
        joints.push(...mid.joints)
        weights.push(...mid.weights)
        solved.set(id, index)
      } else {
        for (const values of [positions, normals]) values.push(...values.slice(other * 3, other * 3 + 3))
        for (const values of [joints, weights]) values.push(...values.slice(other * 4, other * 4 + 4))
      }
      canonical[index] = other ?? index
      extraUVs.push([a, b])
      midpoints.set(pair, index)
      return index
    }
    const next: number[] = []
    const green = (a: number, b: number, c: number, x: number, y: number) => {
      if (y < 0) next.push(a, x, c, x, b, c)
      else next.push(x, b, y, a, x, c, x, y, c)
    }

    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i]!,
        b = indices[i + 1]!,
        c = indices[i + 2]!
      const x = split(a, b),
        y = split(b, c),
        z = split(c, a)
      if (x < 0 && y < 0 && z < 0) next.push(a, b, c)
      else if (x >= 0 && y >= 0 && z >= 0) next.push(a, x, z, x, b, y, z, y, c, x, y, z)
      else {
        if (x >= 0 && z < 0) green(a, b, c, x, y)
        else if (y >= 0 && x < 0) green(b, c, a, y, z)
        else green(c, a, b, z, x)
      }
    }
    mesh.indices = next
  }
  return extraUVs
}
