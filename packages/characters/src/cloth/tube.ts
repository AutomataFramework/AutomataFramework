import type { Segment } from '../garment-support/support.ts'
import {
  scale3D,
  smoothStep,
  add3D,
  angleOf,
  clamp,
  cosine,
  cross,
  dot,
  length3D,
  normalize3D,
  sine,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import { point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'

export const smooth = (value: number) => {
  const share = clamp(value)
  return smoothStep(share)
}
export const mix3D = (a: Vector3D, b: Vector3D, t: number) => add3D(a, scale3D(subtract3D(b, a), t))

/** A cross-section through the body. `front` is turn 0 and `right` is a quarter turn. */
export type Frame3D = { center: Vector3D; right: Vector3D; front: Vector3D; at: number }
type Section = { x: number; y: number }
export type Soup = { corners: Vector3D[]; limit?: number }[]
const columns = 64

/** Body triangles that `keep` accepts, by the share of each corner bound to bones matching `bones`. */
export function trianglesOf(body: BodyMesh, bones: RegExp, keep: (share: number, point: Vector3D) => boolean): Soup {
  const matching = body.rig.joints.map(({ name }) => bones.test(name))
  const corners = Array.from({ length: body.positions.length / 3 }, (_, index) => {
    let share = 0
    for (let slot = index * 4; slot < index * 4 + 4; slot++)
      if (matching[body.joints[slot]!]) share += body.weights[slot]!
    const point = point3D(body.positions, index * 3)
    return { point, kept: keep(share, point) }
  })
  const soup: Soup = []
  for (let i = 0; i < body.indices.length; i += 3) {
    const triangle = body.indices.slice(i, i + 3).map((index) => corners[index]!)
    if (triangle.every(({ kept }) => kept)) soup.push({ corners: triangle.map(({ point }) => point) })
  }
  return soup
}

function hull(points: Section[]) {
  const sorted = points.toSorted((a, b) => a.x - b.x || a.y - b.y)
  function chain(list: Section[]) {
    const result: Section[] = []
    for (const point of list) {
      while (result.length > 1) {
        const a = result.at(-2)!,
          b = result.at(-1)!
        if ((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 0) break
        result.pop()
      }
      result.push(point)
    }
    result.pop()
    return result
  }
  return [...chain(sorted), ...chain(sorted.toReversed())]
}
const compass = Array.from({ length: columns }, (_, column) => {
  const angle = (2 * Math.PI * column) / columns
  return { x: sine(angle), y: cosine(angle) }
})
/** Distances from the frame centre to the convex outline of its slice. Zero where the centre is outside. */
function outline({ center, right, front }: Frame3D, soup: Soup, bound: (point: Section, world: Vector3D) => Section) {
  const normal = cross(right, front)
  const points: Section[] = []
  const height = ({ x, y, z }: Vector3D) =>
    (x - center.x) * normal.x + (y - center.y) * normal.y + (z - center.z) * normal.z
  for (const { corners } of soup) {
    const heights = [height(corners[0]!), height(corners[1]!), height(corners[2]!)] as const
    if (heights[0] < 0 === heights[1] < 0 && heights[1] < 0 === heights[2] < 0) continue
    for (let i = 0; i < 3; i++) {
      const a = heights[i]!,
        b = heights[(i + 1) % 3]!
      if (a < 0 === b < 0) continue
      const world = mix3D(corners[i]!, corners[(i + 1) % 3]!, a / (a - b))
      const local = subtract3D(world, center)
      points.push(bound({ x: dot(local, right), y: dot(local, front) }, world))
    }
  }
  const ring = hull(points)
  return compass.map((ray) => {
    for (const [i, a] of ring.entries()) {
      const b = ring[(i + 1) % ring.length]!
      const edge = { x: b.x - a.x, y: b.y - a.y }
      const area = ray.x * edge.y - ray.y * edge.x
      if (area <= 0) continue
      const along = (ray.y * a.x - ray.x * a.y) / area
      if (along >= 0 && along <= 1) return Math.max(0, (a.x * edge.y - a.y * edge.x) / area)
    }
    return 0
  })
}

/**
 * Wrap convex slices in a sheet. `hang` limits how fast cloth may close in below a wide slice, and `rise` above one,
 * in metres per metre. Both keep hollows such as the sternum, spine and inner thigh bridged.
 */
export function tube3D(
  frames: Frame3D[],
  soup: Soup,
  {
    supports = [],
    room = () => 1,
    hang = () => 1.05,
    rise = 0.78,
    ceiling = Infinity,
    bound = (point: Section) => point,
  }: {
    supports?: readonly Segment[]
    room?: (ray: Vector3D, at: number) => number
    hang?: (at: number) => number
    rise?: number
    ceiling?: number
    bound?: (point: Section, world: Vector3D) => Section
  } = {},
) {
  const rows = frames.map((slice) => {
    const row = outline(slice, soup, bound)
    for (const [column, { x, y }] of compass.entries()) {
      const ray = add3D(scale3D(slice.right, x), scale3D(slice.front, y))
      const weight = room(ray, slice.at)
      if (!weight) continue
      const measured = row[column]!
      for (const support of supports)
        row[column] = Math.max(row[column]!, measured + weight * (support.cast(slice.center, ray) - measured))
    }
    return row
  })
  for (const [index, row] of rows.entries())
    if (row.some((span) => !span)) {
      const near = rows
        .map((other, i) => ({ other, gap: Math.abs(i - index) }))
        .filter(({ other }) => other.every(Boolean))
      const best = near.reduce((a, b) => (b.gap < a.gap ? b : a), near[0]!)
      row.forEach((span, column) => (row[column] = Math.max(span, best.other[column]!)))
    }
  const gap = (row: number) => length3D(subtract3D(frames[row]!.center, frames[row - 1]!.center))
  for (let row = rows.length - 1; row > 0; row--)
    rows[row]!.forEach(
      (span, i) => (rows[row - 1]![i] = Math.max(rows[row - 1]![i]!, span - hang(frames[row]!.at) * gap(row))),
    )
  for (let row = 1; row < rows.length && frames[row]!.at < ceiling; row++)
    rows[row - 1]!.forEach((span, i) => (rows[row]![i] = Math.max(rows[row]![i]!, span - rise * gap(row))))
  // Round the corners without cutting inside the outline.
  for (let pass = 0; pass < 3; pass++) {
    const source = rows.map((row) => row.slice())
    for (const [index, row] of rows.entries())
      row.forEach((span, i) => {
        const above = source[Math.min(index + 1, rows.length - 1)]!,
          below = source[Math.max(index - 1, 0)]!
        const around = (source[index]![(i + 1) % columns]! + source[index]![(i + columns - 1) % columns]!) / 2
        row[i] = Math.max(pass < 2 ? span : 0, span / 2 + around / 4 + (above[i]! + below[i]!) / 8)
      })
  }
  const last = frames.length - 1
  function locate(at: number) {
    let low = 0,
      high = last
    while (high - low > 1) {
      const middle = (low + high) >> 1
      if (frames[middle]!.at <= at) low = middle
      else high = middle
    }
    return { low, share: clamp((at - frames[low]!.at) / (frames[high]!.at - frames[low]!.at)) }
  }
  function frame(at: number): Frame3D {
    const { low, share } = locate(at)
    const a = frames[low]!,
      b = frames[Math.min(low + 1, last)]!
    return {
      at,
      center: mix3D(a.center, b.center, share),
      right: normalize3D(mix3D(a.right, b.right, share)),
      front: normalize3D(mix3D(a.front, b.front, share)),
    }
  }
  function radius(at: number, turn: number) {
    const { low, share } = locate(at)
    const place = (turn - Math.floor(turn)) * columns
    const column = Math.floor(place),
      across = place - column
    const read = (row: number) =>
      rows[row]![column % columns]! * (1 - across) + rows[row]![(column + 1) % columns]! * across
    return read(low) * (1 - share) + read(Math.min(low + 1, last)) * share
  }
  function outward(at: number, turn: number) {
    const { center, right, front } = frame(at)
    const angle = 2 * Math.PI * turn
    return { center, ray: add3D(scale3D(front, cosine(angle)), scale3D(right, sine(angle))) }
  }
  function skin(at: number, turn: number) {
    const { center, ray } = outward(at, turn)
    return add3D(center, scale3D(ray, radius(at, turn)))
  }
  function normal(at: number, turn: number) {
    const step = 0.008
    const around = subtract3D(skin(at, turn + 0.01), skin(at, turn - 0.01))
    const along = subtract3D(skin(at + step, turn), skin(at - step, turn))
    const facing = normalize3D(cross(along, around))
    return dot(facing, outward(at, turn).ray) < 0 ? scale3D(facing, -1) : facing
  }
  return {
    start: frames[0]!.at,
    end: frames[last]!.at,
    radius,
    skin,
    normal,
    /** Where a point sits around the tube: its place along the axis, its turn and its distance from the axis. */
    near(point: Vector3D) {
      const gaps = frames.map(({ center }) => length3D(subtract3D(point, center)))
      const { center, right, front, at } = frames[gaps.indexOf(Math.min(...gaps))]!
      const offset = subtract3D(point, center)
      const [x, y] = [dot(offset, right), dot(offset, front)]
      return { at, center, turn: angleOf(x, y) / (2 * Math.PI), distance: Math.sqrt(x * x + y * y) }
    },
    /** A point on the sheet moved `ease` metres off the body. */
    place(at: number, turn: number, ease = 0) {
      return add3D(skin(at, turn), scale3D(normal(at, turn), ease))
    },
  }
}
