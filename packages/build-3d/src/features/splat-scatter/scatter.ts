import { writeStaticSplats3D } from '@automataframework/3d/bake'
import { clamp, cross3D, length3D, seededRandom, subtract3D, type Vector3D } from '@automataframework/core'
import type { CompiledSectors3D } from '../plan-check/check.ts'
import type { SectorsPlan3D } from '@automataframework/3d/scene'
import { contains2D } from '../plan-geometry/geometry.ts'
import { ceilingAt, floorAt } from '../plan-compile/compile.ts'
import { surfaceSpans3D } from '../surfaces/spans.ts'
import { wallThickness } from '../colliders/build.ts'

type Scatter = NonNullable<SectorsPlan3D['splats']>[number]
type Span = ReturnType<typeof surfaceSpans3D>['spans'][number]
type Point = [number, number, number] & { crown?: { local: number[]; rotation: number[]; height: number } }
export class ScatterError extends Error {}

function stream(seed: number, id: string) {
  let hash = 2166136261
  for (const letter of seed + '/' + id) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619)
  return seededRandom(hash)
}

function byArea(spans: Span[], random: () => number) {
  let area = 0
  const triangles = spans.flatMap(({ points, normal }) => {
    const pieces = []
    for (let index = 0; index < points.length; index += 3) {
      const origin = points[index]!
      const first = subtract3D(points[index + 1]!, origin)
      const second = subtract3D(points[index + 2]!, origin)
      area += length3D(cross3D(first, second)) / 2
      pieces.push({ origin, first, second, normal, end: area })
    }
    return pieces
  })
  if (!(area > 0)) throw new ScatterError('Choose a surface with room to grow.')
  return (lift: number): Point => {
    const pick = random() * area
    const { origin, first, second, normal } = triangles.find(({ end }) => end > pick)!
    const across = Math.sqrt(random())
    const along = random() * across
    const axis = (key: keyof Vector3D) =>
      origin[key] + first[key] * (across - along) + second[key] * along + normal[key] * lift
    return [axis('x'), axis('y'), axis('z')]
  }
}

// Test the stored float32 centre against the same cut, sloped spans as the collision hulls.
function wallTest(plan: CompiledSectors3D) {
  const spans = plan.walls.flatMap((wall) =>
    wall.spans.map((span) => {
      const [x, z] = span.a2D
      const dx = span.b2D[0] - x,
        dz = span.b2D[1] - z
      const squared = dx * dx + dz * dz
      return { ...span, x, z, dx, dz, squared, limit: wallThickness * Math.sqrt(squared) }
    }),
  )
  return ([x, y, z]: Point) =>
    spans.some((span) => {
      const dx = x - span.x,
        dz = z - span.z
      if (Math.abs(dx * span.dz - dz * span.dx) > span.limit) return false
      const along = (dx * span.dx + dz * span.dz) / span.squared
      return (
        along >= 0 &&
        along <= 1 &&
        y >= span.bottomA + (span.bottomB - span.bottomA) * along &&
        y <= span.topA + (span.topB - span.topA) * along
      )
    })
}

const magnitude = (x: number, y: number, z: number) => length3D({ x, y, z })
function crownShape(yaw: number) {
  const cosine = Math.cos(yaw),
    sine = Math.sin(yaw)
  return (x: number, y: number, z: number) => {
    const u = x * cosine + z * sine,
      v = z * cosine - x * sine
    return Math.min(
      magnitude(u / 0.59, (y - 0.34) / 0.62, v / 0.56) - 1,
      magnitude((u - 0.36) / 0.59, (y + 0.1) / 0.55, v / 0.53) - 1,
      magnitude((u + 0.33) / 0.56, (y + 0.16) / 0.57, (v - 0.23) / 0.55) - 1,
      magnitude((u + 0.14) / 0.61, (y + 0.13) / 0.54, (v + 0.34) / 0.59) - 1,
    )
  }
}
function outward(field: ReturnType<typeof crownShape>, x: number, y: number, z: number) {
  const h = 0.001
  const a = field(x + h, y, z) - field(x - h, y, z)
  const b = field(x, y + h, z) - field(x, y - h, z)
  const c = field(x, y, z + h) - field(x, y, z - h)
  // The first covariance axis carries the normal of an isotropic splat.
  const w = magnitude(a, b, c) + a
  const length = magnitude(b, c, w)
  return length ? [0, -c / length, b / length, w / length] : [0, 1, 0, 0]
}

function sampler(
  plan: CompiledSectors3D,
  source: Pick<SectorsPlan3D, 'seed' | 'assets'>,
  spans: Span[],
  entry: Scatter,
  random: () => number,
) {
  const { kind, on, radius, target3D } = entry
  const asset = source.assets?.find((item) => on === 'asset:' + item.id)
  const wall =
    plan.walls.find((item) => on === 'wall:' + item.id) ??
    plan.walls.find((item) => item.spans.some((_, index) => on === 'wall:' + item.id + '-' + index))
  const sector = plan.sectors.find(
    (item) => item.id === (asset?.sector ?? wall?.sector) || on === 'floor:' + item.id || on === 'sector:' + item.id,
  )
  if (!sector) throw new ScatterError('Choose a tree, floor, wall or sector in this plan.')
  const aboveFloor = (candidate: Point): Point | undefined => {
    const point = candidate.map(Math.fround) as Point
    const [x, y, z] = point
    if (!contains2D(sector, [x, z]) || y <= floorAt(sector, [x, z])) return
    if (kind !== 'cloud' && sector.surfaces.ceiling && y >= ceilingAt(sector, [x, z])) return
    return point
  }
  if (kind === 'canopy') {
    if (!asset || (asset.class ?? asset.asset) !== 'tree' || !contains2D(sector, asset.position2D))
      throw new ScatterError('Place the canopy on a tree inside its sector.')
    const [x, z] = asset.position2D
    const floor = floorAt(sector, asset.position2D)
    const centre = target3D ?? [x, floor + radius, z]
    const crown = crownShape(random() * 2 * Math.PI)
    return () => {
      const angle = random() * 2 * Math.PI
      const height = random() * 2 - 1
      const horizontal = Math.sqrt(1 - height * height)
      const dx = horizontal * Math.cos(angle),
        dz = horizontal * Math.sin(angle)
      // All lobes contain the centre. Trace out to the last surface along this ray.
      let low = 0,
        high = 1
      for (let step = 0; step < 12; step++) {
        const mid = (low + high) / 2
        if (crown(dx * mid, height * mid, dz * mid) < 0) low = mid
        else high = mid
      }
      const point = aboveFloor([
        centre[0] + dx * low * radius,
        centre[1] + height * low * radius,
        centre[2] + dz * low * radius,
      ])
      if (!point) return
      const rotation = outward(crown, dx * low, height * low, dz * low)
      const local: Point = [point[0] - x, point[1] - floor, point[2] - z]
      point.crown = { local, rotation, height: height * low }
      return point
    }
  }
  if (asset || target3D) throw new ScatterError('Use a tree and target3D only for a canopy.')
  const floor = spans.filter((span) => span.id === sector.id + '-floor')
  if (kind === 'bush' || kind === 'moss' || kind === 'ivy') {
    const ids = new Set(wall?.spans.map((_, index) => wall.id + '-' + index))
    const surfaces = wall
      ? spans.filter((span) => ids.has(span.id) && (on === 'wall:' + wall.id || on === 'wall:' + span.id))
      : floor
    const point = byArea(surfaces, random)
    const depth = kind === 'bush' ? radius : radius * 0.05
    return () => aboveFloor(point(wallThickness + 0.005 + depth * random()))
  }
  if (wall) throw new ScatterError('Choose a sector for the volume.')
  const point = byArea(floor, random)
  if (kind === 'vista') {
    const far = plan.sectors.reduce((edge, item) => item.loop2D.reduce((max, [x]) => Math.max(x, max), edge), -Infinity)
    return (): Point | undefined => {
      const [, y, z] = point(0)
      const x = Math.fround(far + wallThickness + radius * (2 + random()))
      const height = Math.fround(Math.max(y, sector.floor) + radius * random())
      if (x > far + wallThickness && height > sector.floor) return [x, height, Math.fround(z)]
    }
  }
  return (): Point | undefined => {
    const [x, y, z] = point(0)
    const base = kind === 'cloud' ? ceilingAt(sector, [x, z]) : y
    return aboveFloor([x, base + radius * random(), z])
  }
}

const palette = {
  canopy: [0.25, 0.51, 0.18],
  bush: [0.35, 0.56, 0.19],
  moss: [0.48, 0.57, 0.26],
  ivy: [0.2, 0.42, 0.16],
  cloud: [0.94, 0.95, 0.98],
  mist: [0.8, 0.87, 0.91],
  vista: [0.45, 0.57, 0.69],
}

export function scatterSplats3D(plan: CompiledSectors3D, source: Pick<SectorsPlan3D, 'seed' | 'assets'>) {
  const { spans } = surfaceSpans3D(plan)
  const insideWall = wallTest(plan)
  return (entry: Scatter) => {
    const { count, kind, radius } = entry
    const random = stream(source.seed, entry.id)
    const brush = stream(source.seed, entry.id + '/brush')
    const next = sampler(plan, source, spans, entry, random)
    const positions = new Float32Array(count * 3),
      rotations = new Float32Array(count * 4)
    const scales = new Float32Array(count * 3),
      colours = new Float32Array(count * 3)
    const opacity = new Float32Array(count).fill(kind === 'mist' ? 0.12 : kind === 'cloud' ? 0.4 : 0.9)
    const size = Math.fround(radius / Math.sqrt(count))
    if (!Number.isFinite(size) || size <= 0) throw new ScatterError('Choose a radius in metres that fits in the model.')
    let index = 0
    for (let attempt = 0; attempt < count * 64 + 64 && index < count; attempt++) {
      const point = next()
      if (!point) continue
      if (!point.every(Number.isFinite) || insideWall(point)) continue
      positions.set(point, 3 * index)
      rotations[4 * index + 3] = 1
      scales.set([size, size, size], 3 * index)
      let tint = 0.82 + random() * 0.18
      if (point.crown) {
        positions.set(point.crown.local, 3 * index)
        rotations.set(point.crown.rotation, 4 * index)
        const leaf = clamp(size * (2.3 + brush() * 0.8), radius * 0.01, radius * 0.16)
        scales.fill(leaf, 3 * index, 3 * index + 3)
        opacity[index] = 1
        tint *= 0.82 + brush() * 0.32 + point.crown.height * 0.32
      }
      colours.set(
        palette[kind].map((channel) => (channel * tint - 0.5) / 0.28209479177387814),
        3 * index,
      )
      index++
    }
    if (index < count) throw new ScatterError('Move the scatter clear of floors and solid walls.')
    return writeStaticSplats3D({ positions, rotations, scales, colours, opacity })
  }
}
