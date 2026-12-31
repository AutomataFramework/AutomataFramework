import { loopEdges2D, onSegment2D, type Point2D } from '@automataframework/3d/scene'
import type { Vector3D } from '@automataframework/core'
import type { Portal } from './boxes.ts'

type Corner = { point2D: Point2D; floor: number; ceiling: number }
export type Sector = {
  id: string
  loop2D: Point2D[]
  holes2D?: Point2D[][] | undefined
  triangles: Corner[][]
  ceilingOwner?: number | undefined
}
type Hit = (distance: number, scale: number) => void
type Crossing = (start: Vector3D, end: Vector3D, hit: Hit) => void

function wall(a: Corner, b: Corner, portals: Portal[]): Crossing {
  const [x, z] = a.point2D
  const along = b.point2D[0] - x
  const across = b.point2D[1] - z
  const project = ([u, v]: Point2D) => (u - x) * along + (v - z) * across
  const squared = along * along + across * across
  const cuts = portals
    .filter(({ a2D, b2D }) => onSegment2D(a.point2D, b.point2D, a2D) && onSegment2D(a.point2D, b.point2D, b2D))
    .map(({ a2D, b2D, bottom, top }) => {
      const first = project(a2D),
        last = project(b2D)
      return { low: first < last ? first : last, high: first < last ? last : first, bottom, top }
    })
  return (start, end, hit) => {
    const dx = end.x - start.x,
      dz = end.z - start.z
    const cross = dx * across - dz * along
    const sign = cross < 0 ? -1 : 1
    const scale = cross * sign
    const distance = ((x - start.x) * across - (z - start.z) * along) * sign
    if (distance <= 0 || distance >= scale) return
    const offset = ((x - start.x) * dz - (z - start.z) * dx) * sign
    if (offset < 0 || offset > scale) return
    const height = start.y * (scale - distance) + end.y * distance
    if (
      height < a.floor * (scale - offset) + b.floor * offset ||
      height > a.ceiling * (scale - offset) + b.ceiling * offset
    )
      return
    const position = offset * squared
    for (const cut of cuts) {
      if (
        position > cut.low * scale &&
        position < cut.high * scale &&
        height >= cut.bottom * scale &&
        height <= cut.top * scale
      )
        return
    }
    hit(distance, scale)
  }
}

function surface(triangle: Corner[], side: 'floor' | 'ceiling'): Crossing {
  const edges = triangle.map((corner, index) => {
    const [x, z] = triangle[(index + 1) % 3]!.point2D
    const [u, v] = triangle[(index + 2) % 3]!.point2D
    return { height: corner[side], weight: (p: Vector3D) => (x - p.x) * (v - p.z) - (z - p.z) * (u - p.x) }
  })
  function difference(point: Vector3D) {
    let sum = 0
    for (const edge of edges) sum += edge.weight(point) * (point.y - edge.height)
    return sum
  }
  return (start, end, hit) => {
    const first = difference(start),
      last = difference(end)
    if (first * last >= 0) return
    const distance = first < 0 ? -first : first
    const remaining = last < 0 ? -last : last
    for (const edge of edges) {
      if (edge.weight(start) * remaining + edge.weight(end) * distance < 0) return
    }
    hit(distance, distance + remaining)
  }
}

export function boundaries(sector: Sector, portals: Portal[]) {
  const corners = new Map<string, Corner>()
  const faces: Crossing[] = []
  for (const triangle of sector.triangles) {
    for (const corner of triangle) corners.set(String(corner.point2D), corner)
    faces.push(surface(triangle, 'floor'))
    if (sector.ceilingOwner !== undefined) faces.push(surface(triangle, 'ceiling'))
  }
  for (const loop of [sector.loop2D, ...(sector.holes2D ?? [])]) {
    for (const [a, b] of loopEdges2D(loop)) {
      faces.push(wall(corners.get(String(a))!, corners.get(String(b))!, portals))
    }
  }
  const xs = sector.loop2D.map(([x]) => x)
  const zs = sector.loop2D.map(([, z]) => z)
  const left = Math.min(...xs),
    right = Math.max(...xs),
    near = Math.min(...zs),
    far = Math.max(...zs)
  return (start: Vector3D, end: Vector3D, hit: Hit) => {
    if (
      (start.x < left && end.x < left) ||
      (start.x > right && end.x > right) ||
      (start.z < near && end.z < near) ||
      (start.z > far && end.z > far)
    )
      return
    for (const face of faces) face(start, end, hit)
  }
}

export function walk(sectors: Crossing[], start: Vector3D, end: Vector3D) {
  const hits: [number, number][] = []
  function hit(distance: number, scale: number) {
    // Neighbouring sectors describe the same shared wall in opposite directions.
    for (const [other, denominator] of hits) {
      const delta = distance * denominator - other * scale
      const tolerance = 1e-12 * scale * denominator
      if (delta >= -tolerance && delta <= tolerance) return
    }
    hits.push([distance, scale])
  }
  for (const sector of sectors) sector(start, end, hit)
  return hits.length
}
