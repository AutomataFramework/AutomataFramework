import {
  add3D,
  angleOf,
  clamp,
  dot,
  normalize3D,
  scale3D,
  smoothStep,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import type { ClothParticle } from '@automataframework/3d'
import { point3D } from '../garment-cut/garment-fit.ts'

export type GuideSupports = { hat: { brimY: number } | undefined }
type Hair = {
  positions: Float32Array
  joints: number[]
  weights: number[]
  rigid?: number[]
  capVertices?: number
  solidVertices?: number
  scalp?: { center: Vector3D; radius: number }
  indices?: number[]
  supports?: GuideSupports
}
type Row = { arc: number; point: Vector3D }
type Strand = { id: number; turn: number; covered: boolean; rows: Row[]; vertices: number[]; length: number }

function mean(points: Vector3D[]) {
  return scale3D(
    points.reduce((sum, point) => add3D(sum, point), { x: 0, y: 0, z: 0 }),
    1 / points.length,
  )
}
function sample({ rows }: Strand, arc: number) {
  const end = rows.findIndex((row) => row.arc >= arc)
  if (end <= 0) return rows[0]!.point
  const a = rows[end - 1]!,
    b = rows[end]!
  return add3D(a.point, scale3D(subtract3D(b.point, a.point), (arc - a.arc) / (b.arc - a.arc)))
}

function ordered(hair: Hair, ids: Uint16Array, arcs: Float32Array, origin: Vector3D) {
  const byId = new Map<number, number[]>()
  for (let vertex = 0; vertex < hair.positions.length / 3; vertex++) {
    const id = ids[vertex]!
    if (id === 0xffff) continue
    const vertices = byId.get(id) ?? []
    vertices.push(vertex)
    byId.set(id, vertices)
  }
  const strands: Strand[] = []
  for (const [id, vertices] of byId) {
    const rows: Row[] = []
    // Wisps reuse lower rows for binding but do not extend the lock or move its centreline.
    const limit = hair.solidVertices ?? Infinity
    for (let start = 0; start < vertices.length && vertices[start]! < limit;) {
      const arc = arcs[vertices[start]!]!
      let end = start + 1
      while (end < vertices.length && vertices[end]! < limit && arcs[vertices[end]!] === arc) end++
      rows.push({ arc, point: mean(vertices.slice(start, end).map((v) => point3D(hair.positions, v * 3))) })
      start = end
    }
    const root = rows[0]!.point
    const turn = angleOf(root.x - origin.x, root.z - origin.z)
    const covered = root.y >= (hair.supports?.hat?.brimY ?? Infinity) - 1e-6
    strands.push({ id, vertices, rows, turn, covered, length: rows.at(-1)!.arc })
  }
  strands.sort((a, b) => a.turn - b.turn || a.id - b.id)
  return strands
}

function ring(strands: Strand[], count: number, open = false) {
  if (open) return { strands, count, open }
  let gap = Math.PI / 4,
    first = -1
  for (const [i, strand] of strands.entries()) {
    const delta = strand.turn - strands.at(i - 1)!.turn + (i ? 0 : 2 * Math.PI)
    if (delta > gap) {
      gap = delta
      first = i
    }
  }
  if (first > 0) strands.push(...strands.splice(0, first))
  return { strands, count, open: first >= 0 }
}

function rings(strands: Strand[], count: number) {
  const boundaries = strands.flatMap((strand, index) =>
    strand.covered !== strands.at(index - 1)!.covered ? [index] : [],
  )
  if (!boundaries.length) return [ring(strands, count)]
  // A contiguous hat edge ends both arcs. Interleaved layers instead have their own angular gaps.
  const contiguous = boundaries.length === 2
  if (contiguous) strands.push(...strands.splice(0, boundaries[0]!))
  const first = strands.filter((strand) => strand.covered === strands[0]!.covered)
  const second = strands.filter((strand) => strand.covered !== strands[0]!.covered)
  const share = clamp(Math.round((count * first.length) / strands.length), 1, count - 1)
  return [ring(first, share, contiguous), ring(second, count - share, contiguous)]
}

export function bindGuides(hair: Hair, ids: Uint16Array, arcs: Float32Array, particles: ClothParticle[]) {
  const point = (vertex: number) => point3D(hair.positions, 3 * vertex)
  const cap = (hair.rigid ?? []).slice(0, hair.capVertices)
  const origin = cap.length ? mean(cap.map(point)) : { x: 0, y: 0, z: 0 }
  const brim = (hair.supports?.hat?.brimY ?? Infinity) - 0.005
  const held = new Set<number>()
  // Hold the entire triangle across the lip, including the first row below it.
  if (hair.indices && hair.supports?.hat)
    for (let i = 0; i < hair.indices.length; i += 3) {
      const face = hair.indices.slice(i, i + 3)
      if (face.some((vertex) => point(vertex).y >= brim)) for (const vertex of face) held.add(vertex)
    }
  const locks = ordered(hair, ids, arcs, origin)
  const target = locks.length < 8 ? locks.length : clamp(Math.round(locks.length / 3), 8, 12)
  if (particles.length + 1 + target * 4 > 128) throw Error('Lower hair locks to stay within 128 secondary nodes.')
  function add(rest: Vector3D, vertices: number[], level: number, covered = false) {
    const distance = (v: number) => {
      const d = subtract3D(point(v), rest)
      return dot(d, d)
    }
    const nearest = vertices.reduce((a, b) => (distance(a) <= distance(b) ? a : b), vertices[0] ?? 0)
    const quad = (data: number[]) => data.slice(nearest * 4, nearest * 4 + 4) as [number, number, number, number]
    const direction = subtract3D(rest, origin)
    const normal = dot(direction, direction) ? normalize3D(direction) : { x: 0, y: 1, z: 0 }
    particles.push({
      kind: 'spring',
      region: 'hair',
      position: [rest.x, rest.y, rest.z],
      joints: quad(hair.joints),
      weights: quad(hair.weights),
      parent: level > 0 ? particles.length - 1 : -1,
      pinned: level < 0,
      ...(level >= 0 && { depth: level / 3 }),
      ...(level === 0 && { normal: [normal.x, normal.y, normal.z] as [number, number, number] }),
      ...(covered && level < 2 && { cap: 0 }),
    })
  }
  const anchor = particles.length
  add(origin, cap, -1)
  const indices = new Uint8Array((hair.positions.length / 3) * 4).fill(anchor)
  const weights = new Float32Array(indices.length)
  for (let i = 0; i < indices.length; i += 4) weights[i] = 1
  for (const { strands, count, open } of rings(locks, target)) {
    const guides = Array.from({ length: count }, (_, index) => {
      const begin = Math.round((index * strands.length) / count)
      const end = Math.round(((index + 1) * strands.length) / count)
      const members = strands.slice(begin, end)
      const centre = (begin + end - 1) / 2
      const start = particles.length
      const length = Math.max(...members.map((s) => s.length))
      const covered = members[0]!.covered
      const vertices = members.flatMap((s) => s.vertices)
      for (let level = 0; level < 4; level++) {
        const arc = length * (level / 3)
        add(mean(members.filter((s) => s.length >= arc).map((s) => sample(s, arc))), vertices, level, covered)
      }
      return { start, length, centre }
    })
    for (const [rank, strand] of strands.entries()) {
      const next = guides.findIndex((g) => g.centre >= rank)
      const left = guides.at(next < 0 ? -1 : next - 1)!
      const right = guides[next < 0 ? 0 : next]!
      const a = open && next === 0 ? right : left
      const b = open && next < 0 ? left : right
      const from = a.centre - (a.centre > rank ? strands.length : 0)
      const to = b.centre + (b.centre < rank ? strands.length : 0)
      const wB = a === b ? 0 : smoothStep((rank - from) / (to - from))
      const wA = 1 - wB
      const length = wA * a.length + wB * b.length
      for (const vertex of strand.vertices) {
        // A folded row can straddle the opening even when its centreline is free.
        const tucked = held.has(vertex) || point(vertex).y >= brim
        if (tucked && !strand.covered) continue
        const t = length ? clamp(arcs[vertex]! / length, 0, tucked ? 1 / 3 : 1) : 0
        const s = Math.min(2, Math.floor(3 * t)),
          u = 3 * t - s
        indices.set([a.start + s, a.start + s + 1, b.start + s, b.start + s + 1], vertex * 4)
        const shares = [wA * (1 - u), wA * u, wB * (1 - u), wB * u]
        const sum = shares.reduce((x, y) => x + y)
        weights.set(
          shares.map((w) => w / sum),
          vertex * 4,
        )
      }
    }
  }
  if (hair.scalp && hair.supports) {
    // Closely spaced locks share guides. Bound their radial directions, including both edges of each card.
    const normals = particles.map(() => [] as Vector3D[])
    for (let v = 0; v < ids.length; v++) {
      if (ids[v] === 0xffff) continue
      const radial = normalize3D(subtract3D(point(v), hair.scalp.center))
      for (let i = v * 4; i < v * 4 + 4; i++) if (weights[i]! > 0) normals[indices[i]!]!.push(radial)
    }
    for (const [index, values] of normals.entries()) {
      const node = particles[index]!
      if (!values.length || node.kind !== 'spring' || node.pinned || node.cap === 0 || node.normal) continue
      const drop = hair.scalp.center.y - node.position[1]
      const free = smoothStep(clamp((drop / hair.scalp.radius - 0.3) / 0.7))
      const travel = 0.008 + 0.047 * free
      const axis = normalize3D(mean(values))
      if (!dot(axis, axis)) continue
      const cosine = values.reduce((low, value) => Math.min(low, dot(axis, value)), 1)
      node.cardCone = { axis: [axis.x, axis.y, axis.z], sine: Math.sqrt(1 - Math.max(0, cosine) ** 2), travel }
    }
  }
  return { _CLOTH_PARTICLES: indices, _CLOTH_WEIGHTS: weights }
}
