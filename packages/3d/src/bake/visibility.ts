import { lower, upper, vertexPoint, key, girths } from './surface/sampling.ts'
import { add3D, scale3D, cross, dot, normalize3D, subtract3D } from '@automataframework/core'
import type { Mesh, Model } from '../models/model.ts'

type Point = { x: number; y: number; z: number }
type Face = { origin: Point; first: Point; second: Point; region: number; normal: Point }
export type Coverage = 'rigid' | 'contact' | 'cuff' | 'enclosed'
function hit(face: Face, origin: Point, direction: Point, start: number, end: number) {
  const across = cross(direction, face.second)
  const determinant = dot(face.first, across)
  if (determinant > -1e-12 && determinant < 1e-12) return false
  const offset = subtract3D(origin, face.origin)
  const u = dot(offset, across) / determinant
  if (u < 0 || u > 1) return false
  const other = cross(offset, face.first)
  const v = dot(direction, other) / determinant
  if (v < 0 || u + v > 1) return false
  const distance = dot(face.second, other) / determinant
  return distance >= start && distance <= end
}
export function garmentIndex(model: Model) {
  const body = new Map<number, number>()
  for (const mesh of model.meshes) {
    const region = mesh.regions?.[0] ?? 0
    if (region < 16 && region !== 5) girths(mesh, body)
  }
  const panels = new Map<Mesh, { girth: Map<number, number>; narrow: boolean; rank: number }>()
  let outerRank = -Infinity
  const overlays = new Set<number>()
  const wear = new Map<number, number>()
  const ranks = new Map<number, number>()
  let width = 0.03
  for (const mesh of model.meshes)
    for (const value of mesh.positions) width = upper(width, (value < 0 ? -value : value) / 32)
  const cell = (value: number) => Math.floor(value / width)
  const metadata = model.source.extras as { automataLayerMask?: unknown } | undefined
  const layers = typeof metadata?.automataLayerMask === 'number' ? metadata.automataLayerMask : -1
  const grid = new Map<number, Face[]>()
  const shadows = new Map<number, Face[]>()
  const span = 0.06
  for (const mesh of model.meshes) {
    const { indices, positions, regions } = mesh
    const extras = mesh.extras as
      { automataWears?: boolean; automataLayer?: number; automataLayerOrder?: number } | undefined
    const slot = extras?.automataLayer ?? (regions?.[0] ?? 0) - 16
    if (slot < 0 || slot > 30 || !((layers >>> slot) & 1)) continue
    if ((regions?.[0] ?? 0) < 16) continue
    const rank = extras?.automataLayerOrder ?? slot
    const girth = girths(mesh)
    // Compare the whole panel with the same body slices. A partial overlay can
    // have a higher rank without being the outer shell that wraps a joint.
    const narrow = [...girth].reduce((sum, [row, length]) => sum + length - (body.get(row) ?? 0), 0) < 0
    panels.set(mesh, { girth, narrow, rank })
    if (!narrow) outerRank = upper(outerRank, rank)
    for (let i = 0; i < indices.length; i += 3) {
      const region = regions?.[indices[i]!] ?? 0
      if (region < 16) continue
      ranks.set(region, rank)
      if (narrow) overlays.add(region)
      if (extras?.automataWears) wear.set(region, slot)
      const origin = vertexPoint(positions, indices[i]!),
        b = vertexPoint(positions, indices[i + 1]!),
        c = vertexPoint(positions, indices[i + 2]!)
      const first = subtract3D(b, origin),
        second = subtract3D(c, origin)
      const face = { origin, first, second, region, normal: normalize3D(cross(first, second)) }
      // Index the prism behind each face once. Overlay samples then need a single cell.
      for (const [cells, depth] of [
        [grid, 0],
        [shadows, span],
      ] as const) {
        const bounds = (axis: keyof Point) => {
          const delta = depth * face.normal[axis]
          return [
            cell(lower(origin[axis], b[axis], c[axis]) - upper(0, delta)),
            cell(upper(origin[axis], b[axis], c[axis]) - lower(0, delta)),
          ] as const
        }
        const [left, right] = bounds('x'),
          [bottom, top] = bounds('y'),
          [back, front] = bounds('z')
        for (let x = left; x <= right; x++)
          for (let y = bottom; y <= top; y++)
            for (let z = back; z <= front; z++) {
              const id = key(x, y, z)
              const bucket = cells.get(id)
              if (bucket) bucket.push(face)
              else cells.set(id, [face])
            }
      }
    }
  }
  function covered(origin: Point, direction: Point, region: number, mode: Coverage, shell = false) {
    const rank = ranks.get(region) ?? -1
    const start = mode === 'rigid' ? 0 : -0.004
    const contact = region < 16 ? 0.022 : 0.06
    const enclosure = region < 16 ? 0.065 : 0.062
    const range = mode === 'rigid' ? 0.04 : shell ? enclosure : contact
    const facing = shell ? 0.25 : mode !== 'rigid' && region < 16 ? 0.1 : undefined
    const end = start + range
    const bounds = (value: number, axis: number) => {
      const a = value + start * axis,
        b = value + end * axis
      return [cell(lower(a, b)), cell(upper(a, b))] as const
    }
    const [left, right] = bounds(origin.x, direction.x),
      [bottom, top] = bounds(origin.y, direction.y),
      [back, front] = bounds(origin.z, direction.z)
    let blocker: number | undefined
    for (let x = left; x <= right; x++)
      for (let y = bottom; y <= top; y++)
        for (let z = back; z <= front; z++) {
          const faces = grid.get(key(x, y, z))
          if (!faces) continue
          // Test the actual sample, never its triangle centre. Even a narrow band
          // can hide the layer below it only inside the band's footprint.
          for (const face of faces) {
            if (ranks.get(face.region)! <= rank) continue
            if (facing !== undefined && dot(face.normal, direction) <= facing) continue
            if (!hit(face, origin, direction, start, end)) continue
            if (!wear.size) return face.region
            // Two distinct coverings leave this point behind the immediate lining.
            if (blocker && blocker !== face.region) return -1
            blocker = face.region
          }
        }
    return blocker
  }
  const highest = [...ranks.values()].reduce((value, rank) => upper(value, rank), -Infinity)
  function overlay(origin: Point, normal: Point, region: number, margin: number) {
    const rank = ranks.get(region)
    if (rank === undefined || rank === highest) return Infinity
    let nearest = Infinity
    const faces = shadows.get(key(cell(origin.x), cell(origin.y), cell(origin.z)))
    if (!faces) return nearest
    for (const face of faces) {
      if (ranks.get(face.region)! <= rank || dot(face.normal, normal) < 0.25) continue
      const distance = dot(subtract3D(face.origin, origin), face.normal)
      if (distance < 0 || distance > span || distance >= nearest) continue
      if (!hit(face, origin, face.normal, 0, span)) continue
      if (margin) {
        if (!overlays.has(face.region)) continue
        const across = normalize3D(face.first)
        const along = cross(face.normal, across)
        const coveredAt = (ray: Point, delta: number) =>
          covered(add3D(origin, scale3D(ray, delta)), face.normal, region, 'contact') === face.region
        if (![across, along].every((ray) => coveredAt(ray, margin) && coveredAt(ray, -margin))) continue
      }
      nearest = distance
    }
    return nearest
  }
  function covering(origin: Point, normal: Point, region: number, mode: Coverage = 'rigid') {
    const direct = covered(origin, normal, region, mode)
    if (direct && region >= 16 && mode === 'enclosed' && overlays.has(direct))
      return overlay(origin, normal, region, 0.01) < Infinity ? direct : false
    if (direct) {
      if (mode !== 'cuff') return direct
      // A bent joint can expose skin on either side of an opening.
      for (const dy of [-0.018, 0.018])
        if (!covered({ ...origin, y: origin.y + dy }, normal, region, mode)) return false
      return direct
    }
    if (mode !== 'enclosed') return false
    if (region >= 16 && overlay(origin, normal, region, 0.01) < Infinity) return -1
    // Beyond contact distance, require the same fabric around the whole point.
    const layer = covered(origin, normal, region, mode, true)
    if (!layer) return false
    for (const axis of ['x', 'y', 'z'] as const)
      for (const delta of [-0.014, 0.014])
        if (layer !== covered({ ...origin, [axis]: origin[axis] + delta }, normal, region, mode, true)) return false
    return layer
  }
  const hidden = (...args: Parameters<typeof covering>) => Boolean(covering(...args))
  return Object.assign(hidden, { panels, outerRank, body, overlay, covering, wear })
}
