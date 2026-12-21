import { clamp, length3D } from '@automataframework/core'
import type { Appearance3D } from '../appearance-schema/schema.ts'
import { smoothNormals3D } from '../body-shape/body.ts'
import type { shapeFace3D } from '../face-shape/face.ts'

export type BodyMesh = ReturnType<typeof shapeFace3D>
type Point = { x: number; y: number; z: number; nx: number; ny: number; nz: number; arm: number }
export function surface(
  positions: number[],
  indices: number[],
  coordinates: number[],
  joints: number[],
  weights: number[],
  pins: number[],
) {
  const vertices = new Float32Array(positions)
  return {
    positions: vertices,
    indices,
    coordinates,
    joints,
    weights,
    pins,
    normals: smoothNormals3D(vertices, indices),
  }
}

function interpolate(first: Point, last: Point, t: number) {
  const point = { ...first }
  for (const key of Object.keys(point) as (keyof Point)[]) point[key] += t * (last[key] - first[key])
  return point
}

function clip(points: Point[], distance: (point: Point) => number) {
  const result: Point[] = []
  for (const [index, end] of points.entries()) {
    const start = points.at(index - 1)!
    const a = distance(start),
      b = distance(end)
    if (a * b < 0) result.push(interpolate(start, end, a / (a - b)))
    if (b >= 0) result.push(end)
  }
  return result
}

export function fitGarment3D(body: BodyMesh, garment: Appearance3D['garment']) {
  const joint = (name: string) => body.rig.joints.find((item) => item.name === name)!.bind
  const sections = garment.sections.map(({ landmark, ease }) => ({ y: joint(landmark)[13]!, ease }))
  const bottom = sections[0]!.y - garment.hem,
    top = sections.at(-1)!.y
  const center = joint('pelvis')[12]!
  const cuff = joint('upperarm_l')[13]! * (1 - garment.sleeve) + joint('hand_l')[13]! * garment.sleeve
  const normals = smoothNormals3D(body.positions, body.indices)
  const source = Array.from({ length: body.positions.length / 3 }, (_, index) => {
    const offset = 3 * index
    const name = body.rig.joints[body.joints[index * 4]!]!.name
    return {
      x: body.positions[offset]!,
      y: body.positions[offset + 1]!,
      z: body.positions[offset + 2]!,
      nx: normals[offset]!,
      ny: normals[offset + 1]!,
      nz: normals[offset + 2]!,
      arm: /arm_|hand_|index_|thumb_|middle_|ring_|pinky_/.test(name) ? 1 : 0,
    }
  })
  const positions: number[] = [],
    indices: number[] = [],
    coordinates: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    pins: number[] = []
  const anchors: { vertex: number; x: number; y: number; z: number }[] = []
  const ids = new Map<string, number>()
  const boundaries = new Map<string, [number, number]>()
  function addVertex(point: Point) {
    const { x, y, z, nx, ny, nz } = point
    const key = [x, y, z].map((value) => value.toFixed(7)).join()
    const existing = ids.get(key)
    if (existing !== undefined) return existing
    const index = positions.length / 3
    ids.set(key, index)
    let nearest = 0,
      best = Infinity
    for (let i = 0; i < source.length; i++) {
      const other = source[i]!
      const distance = (other.x - x) ** 2 + (other.y - y) ** 2 + (other.z - z) ** 2
      if (distance < best) {
        best = distance
        nearest = i
      }
    }
    const upper = Math.max(
      1,
      sections.findIndex((section) => section.y >= y - 1e-7),
    )
    const low = sections[upper - 1]!,
      high = sections[upper]!
    const ease = low.ease + Math.max(0, (y - low.y) / (high.y - low.y)) * (high.ease - low.ease)
    if (sections.some((section) => Math.abs(section.y - y) < 1e-7)) {
      pins.push(index)
      anchors.push({ vertex: index, x, y, z })
    }
    const length = length3D({ x: nx, y: ny, z: nz }) || 1
    for (const depth of [ease, Math.max(ease * 0.25, ease - garment.thickness)]) {
      positions.push(x + (nx * depth) / length, y + (ny * depth) / length, z + (nz * depth) / length)
      joints.push(...body.joints.slice(nearest * 4, nearest * 4 + 4))
      weights.push(...body.weights.slice(nearest * 4, nearest * 4 + 4))
    }
    const u = clamp(0.5 + (x - center) * 0.95, 0, 1),
      v = (top - y) / (top - Math.min(bottom, cuff))
    coordinates.push(u, v * 0.74, u, 0.79 + v * 0.04)
    return index
  }
  const used = new Set<string>()
  function panel(points: Point[]) {
    const polygon = [...new Set(points.map(addVertex))]
    if (polygon.length < 3) return
    const edges = polygon.map((b, i) => polygon.at(i - 1)! + ',' + b)
    if (edges.some((edge) => used.has(edge))) return
    for (const edge of edges) used.add(edge)
    for (let i = 2; i < polygon.length; i++) {
      const a = polygon[0]!,
        b = polygon[i - 1]!,
        c = polygon[i]!
      indices.push(a, b, c, a + 1, c + 1, b + 1)
    }
  }
  function boundary(a: number, b: number) {
    if (!boundaries.delete(b + ',' + a)) boundaries.set(a + ',' + b, [a, b])
  }
  // Leave a vent where the sleeve and torso would occupy the same space.
  const clearance = 3 * Math.max(...sections.map((section) => section.ease))
  const vent = new Set(
    source.filter(
      (point) =>
        point.y >= bottom &&
        point.y <= top &&
        source.some((other) => {
          if (Math.abs(other.y - point.y) > clearance) return false
          const x = other.x - point.x,
            y = other.y - point.y,
            z = other.z - point.z
          return (
            x * x + y * y + z * z < clearance * clearance &&
            point.nx * x + point.ny * y + point.nz * z > -0.005 &&
            point.nx * other.nx + point.ny * other.ny + point.nz * other.nz < -0.25
          )
        }),
    ),
  )
  const levels = [...new Set([Math.min(bottom, cuff), bottom, ...sections.map((section) => section.y)])]
  for (let i = 0; i < body.indices.length; i += 3) {
    const triangle = body.indices.slice(i, i + 3).map((index) => source[index]!)
    if (triangle.some((point) => vent.has(point))) continue
    const fabric = clip(triangle, (p) => p.y - bottom - p.arm * (cuff - bottom))
    if (fabric.length < 3) continue
    for (let row = 1; row < levels.length; row++) {
      const band = clip(
        clip(fabric, (p) => p.y - levels[row - 1]!),
        (p) => levels[row]! - p.y,
      )
      if (band.length < 3) continue
      if (garment.closure === 'open' && band.every((p) => p.z > 0)) {
        panel(clip(band, (p) => p.x - center - 0.012))
        panel(clip(band, (p) => center - p.x - 0.012))
      } else panel(band)
    }
  }
  // A seam can meet another at a single point. Give each fan its own rim.
  const fans = new Map<number, Map<number, number>>()
  for (let i = 0; i < indices.length; i += 6) {
    for (let j = 0; j < 3; j++) {
      const vertex = indices[i + j]!
      const next = indices[i + ((j + 1) % 3)]!
      const last = indices[i + ((j + 2) % 3)]!
      if (!fans.has(vertex)) fans.set(vertex, new Map())
      fans.get(vertex)!.set(next, last)
    }
  }
  for (const [vertex, fan] of fans) {
    const ends = new Set(fan.values())
    const starts = [...fan.keys()].filter((index) => !ends.has(index))
    for (const start of starts.slice(1)) {
      const copy = positions.length / 3
      positions.push(...positions.slice(vertex * 3, vertex * 3 + 6))
      coordinates.push(...coordinates.slice(vertex * 2, vertex * 2 + 4))
      joints.push(...joints.slice(vertex * 4, vertex * 4 + 8))
      weights.push(...weights.slice(vertex * 4, vertex * 4 + 8))
      const neighbors = new Set<number>()
      let next: number | undefined = start
      while (next !== undefined && !neighbors.has(next)) {
        neighbors.add(next)
        next = fan.get(next)
      }
      for (let i = 0; i < indices.length; i += 6) {
        for (let j = 0; j < 3; j++)
          if (indices[i + j] === vertex && neighbors.has(indices[i + ((j + 1) % 3)]!)) {
            indices[i + j] = copy
            indices[i + 3 + ((3 - j) % 3)] = copy + 1
          }
      }
    }
  }
  for (let i = 0; i < indices.length; i += 6)
    for (let j = 0; j < 3; j++) boundary(indices[i + j]!, indices[i + ((j + 1) % 3)]!)
  for (const [a, b] of boundaries.values()) indices.push(b, a, a + 1, b, a + 1, b + 1)
  return { ...surface(positions, indices, coordinates, joints, weights, pins), anchors }
}
