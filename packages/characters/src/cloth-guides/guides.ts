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
import type { GarmentSupports } from '../garment-support/support.ts'

type Hair = {
  positions: Float32Array
  joints: number[]
  weights: number[]
  rigid?: number[]
  capVertices?: number
  supports?: GarmentSupports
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
    for (let start = 0; start < vertices.length;) {
      const arc = arcs[vertices[start]!]!
      let end = start + 1
      while (end < vertices.length && arcs[vertices[end]!] === arc) end++
      rows.push({ arc, point: mean(vertices.slice(start, end).map((v) => point3D(hair.positions, v * 3))) })
      start = end
    }
    const root = rows[0]!.point
    const turn = angleOf(root.x - origin.x, root.z - origin.z)
    const covered = root.y >= (hair.supports?.hat?.brimY ?? Infinity) - 1e-6
    strands.push({ id, vertices, rows, turn, covered, length: rows.at(-1)!.arc })
  }
  strands.sort((a, b) => a.turn - b.turn || a.id - b.id)
  let gap = Math.PI / 4,
    first = -1
  for (const [i, strand] of strands.entries()) {
    const delta = strand.turn - strands.at(i - 1)!.turn + (i ? 0 : 2 * Math.PI)
    if (delta > gap) {
      gap = delta
      first = i
    }
  }
  if (first < 0) first = strands.findIndex((s, i) => s.covered !== strands.at(i - 1)!.covered)
  if (first > 0) strands.push(...strands.splice(0, first))
  return { strands, open: first >= 0 }
}

function groups(strands: Strand[]) {
  const count = strands.length
  const target = count < 8 ? count : clamp(Math.round(count / 3), 8, 12)
  const runs: { start: number; size: number; guides: number }[] = []
  for (const [i, strand] of strands.entries()) {
    if (!i || strand.covered !== strands[i - 1]!.covered) runs.push({ start: i, size: 0, guides: 1 })
    runs.at(-1)!.size++
  }
  if (runs.length > 12) throw RangeError('Hat cover needs more than twelve contiguous guides.')
  for (let i = runs.length; i < target; i++) {
    const widest = runs.reduce((a, b) => (a.size / a.guides >= b.size / b.guides ? a : b))
    widest.guides++
  }
  return runs.flatMap(({ start, size, guides }) =>
    Array.from({ length: guides }, (_, i) => {
      const begin = start + Math.round((i * size) / guides),
        end = start + Math.round(((i + 1) * size) / guides)
      return { members: strands.slice(begin, end), centre: (begin + end - 1) / 2 }
    }),
  )
}

export function bindGuides(hair: Hair, ids: Uint16Array, arcs: Float32Array, particles: ClothParticle[]) {
  const point = (vertex: number) => point3D(hair.positions, 3 * vertex)
  const cap = (hair.rigid ?? []).slice(0, hair.capVertices)
  const origin = cap.length ? mean(cap.map(point)) : { x: 0, y: 0, z: 0 }
  const { strands, open } = ordered(hair, ids, arcs, origin)
  const sets = groups(strands)
  if (particles.length + 1 + sets.length * 4 > 128) throw Error('Lower hair locks to stay within 128 secondary nodes.')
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
  const guides = sets.map(({ members, centre }) => {
    const start = particles.length
    const length = Math.max(...members.map((s) => s.length))
    const covered = members[0]!.covered
    const vertices = members.flatMap((s) => s.vertices)
    for (let level = 0; level < 4; level++) {
      const arc = length * (level / 3)
      add(mean(members.filter((s) => s.length >= arc).map((s) => sample(s, arc))), vertices, level, covered)
    }
    return { start, length, centre, covered }
  })
  const indices = new Uint8Array((hair.positions.length / 3) * 4).fill(anchor)
  const weights = new Float32Array(indices.length)
  for (let i = 0; i < indices.length; i += 4) weights[i] = 1
  for (const [rank, strand] of strands.entries()) {
    const next = guides.findIndex((g) => g.centre >= rank)
    const left = guides.at(next < 0 ? -1 : next - 1)!
    const right = guides[next < 0 ? 0 : next]!
    const a = (open && next === 0) || left.covered !== strand.covered ? right : left
    const b = (open && next < 0) || right.covered !== strand.covered ? left : right
    const from = a.centre - (a.centre > rank ? strands.length : 0)
    const to = b.centre + (b.centre < rank ? strands.length : 0)
    const wB = a === b ? 0 : smoothStep((rank - from) / (to - from))
    const wA = 1 - wB
    const length = wA * a.length + wB * b.length
    for (const vertex of strand.vertices) {
      const t = length ? clamp(arcs[vertex]! / length) : 0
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
  return { _CLOTH_PARTICLES: indices, _CLOTH_WEIGHTS: weights }
}
