import {
  scale3D,
  add3D,
  angleOf,
  clamp,
  cosine,
  dot,
  length3D,
  sine,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import { landmarks3D, point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'
import { scalpBand } from './texture.ts'
import { smooth } from '../cloth/tube.ts'

const quarter = Math.PI / 2
const columns = 72,
  rows = 40
const lowest = -1.15
// Elevation of the hairline in degrees by turn from the face to the nape: a soft peak, receding temples, a tapered
// sideburn, a notch over the ear and a clean nape.
const contour = [
  [0, 41],
  [22, 43],
  [40, 37],
  [54, 24],
  [64, 2],
  [72, -17],
  [80, -14],
  [88, 3],
  [108, 4],
  [122, -8],
  [136, -28],
  [156, -38],
  [180, -41],
] as const
/** Elevation of the hairline at a turn around the head, both in radians. */
export function hairline3D(turn: number) {
  const degrees = (Math.abs(angleOf(sine(turn), cosine(turn))) * 180) / Math.PI
  let i = 1
  while (i < contour.length - 1 && contour[i]![0] < degrees) i++
  const [from, low] = contour[i - 1]!,
    [to, high] = contour[i]!
  return ((low + (high - low) * smooth((degrees - from) / (to - from))) * Math.PI) / 180
}
export const facing3D = (turn: number, rise: number) => {
  const flat = cosine(rise)
  return { x: sine(turn) * flat, y: sine(rise), z: cosine(turn) * flat }
}

/** Pick the least or most of each value and its neighbours around the head. */
const sweep = (table: number[][], pick: (...values: number[]) => number, reach: number) =>
  table.map((row) =>
    row.map((_, i) =>
      pick(...Array.from({ length: 2 * reach + 1 }, (_value, k) => row[(i + k - reach + columns) % columns]!)),
    ),
  )

export type Scalp3D = ReturnType<typeof scalp3D>
/** Measure the skull from inside. Narrow bumps such as ears are removed, and `bulk` keeps them for clearance. */
export function scalp3D(body: BodyMesh) {
  const joint = landmarks3D(body)
  const head = body.rig.joints.findIndex(({ name }) => name === 'head')
  const middle = joint('head').x
  let crown = -Infinity,
    front = -Infinity,
    back = Infinity
  const vertices = Array.from({ length: body.positions.length / 3 }, (_, i) => {
    const point = point3D(body.positions, 3 * i)
    const bound = body.joints[4 * i] === head
    if (bound) crown = Math.max(crown, point.y)
    return { point, bound }
  })
  for (const { point, bound } of vertices)
    if (bound && point.y > crown - 0.09 && Math.abs(point.x - middle) < 0.03) {
      front = Math.max(front, point.z)
      back = Math.min(back, point.z)
    }
  const radius = (front - back) / 2
  const center = { x: middle, y: crown - 1.02 * radius, z: (front + back) / 2 }
  const faces: { a: Vector3D; ab: Vector3D; ac: Vector3D; heart: Vector3D; aside: number }[] = []
  for (let i = 0; i < body.indices.length; i += 3) {
    const corners = body.indices.slice(i, i + 3).map((index) => vertices[index]!)
    if (!corners.every(({ point }) => point.y > center.y - 2.2 * radius && Math.abs(point.x - middle) < 1.6 * radius))
      continue
    const [a, b, c] = corners.map(({ point }) => subtract3D(point, center)) as [Vector3D, Vector3D, Vector3D]
    const heart = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z: (a.z + b.z + c.z) / 3 }
    const wide = Math.max(...[a, b, c].map((corner) => length3D(subtract3D(corner, heart)))) + 1e-6
    faces.push({ a, ab: subtract3D(b, a), ac: subtract3D(c, a), heart, aside: dot(heart, heart) - wide * wide })
  }
  // This runs for every face along 3,000 rays, so it works on plain numbers.
  function cast(ray: Vector3D) {
    const { x, y, z } = ray
    let near = 0
    for (const { a, ab, ac, heart, aside } of faces) {
      // Most faces lie behind the ray, or it passes by the sphere around them.
      const along = x * heart.x + y * heart.y + z * heart.z
      if (aside > 0 && (along <= 0 || along * along < aside)) continue
      const px = y * ac.z - z * ac.y,
        py = z * ac.x - x * ac.z,
        pz = x * ac.y - y * ac.x
      const area = ab.x * px + ab.y * py + ab.z * pz
      if (Math.abs(area) < 1e-12) continue
      const u = (-a.x * px - a.y * py - a.z * pz) / area
      if (u < 0 || u > 1) continue
      const qx = a.z * ab.y - a.y * ab.z,
        qy = a.x * ab.z - a.z * ab.x,
        qz = a.y * ab.x - a.x * ab.y
      const v = (x * qx + y * qy + z * qz) / area
      if (v < 0 || u + v > 1) continue
      near = Math.max(near, (ac.x * qx + ac.y * qy + ac.z * qz) / area)
    }
    return Math.min(near, 1.9 * radius)
  }
  const angle = (row: number) => lowest + ((quarter - lowest) * row) / rows
  const raw = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns }, (_value, column) => cast(facing3D((2 * Math.PI * column) / columns, angle(row)))),
  )
  for (const row of raw) {
    const filled = row.filter(Boolean)
    const mean = filled.reduce((sum, value) => sum + value, 0) / (filled.length || 1)
    row.forEach((value, i) => (row[i] = value || mean || radius))
  }
  let skull = sweep(sweep(raw, Math.min, 5), Math.max, 5)
  for (let pass = 0; pass < 2; pass++)
    skull = skull.map((row, i) =>
      row.map((value, k) => {
        const beside = (row[(k + 1) % columns]! + row[(k + columns - 1) % columns]!) / 2
        const above = skull[Math.min(i + 1, rows)]![k]!,
          below = skull[Math.max(i - 1, 0)]![k]!
        return value / 2 + beside / 4 + (above + below) / 8
      }),
    )
  // Clearance takes the most of each neighbourhood, because an ear is narrower than the grid.
  const around = sweep(raw, Math.max, 1)
  const bulk = around.map((row, i) =>
    row.map((value, k) => {
      const below = around[Math.max(i - 1, 0)]![k]!,
        above = around[Math.min(i + 1, rows)]![k]!
      return Math.max(value, below, above)
    }),
  )
  function read(table: number[][], direction: Vector3D) {
    const rise = angleOf(direction.y, Math.sqrt(direction.x * direction.x + direction.z * direction.z))
    const down = clamp((rise - lowest) / (quarter - lowest)) * rows
    const place = ((angleOf(direction.x, direction.z) / (2 * Math.PI) + 1) % 1) * columns
    const row = Math.min(Math.floor(down), rows - 1),
      column = Math.floor(place)
    const across = (line: number[]) =>
      line[column % columns]! * (1 - place + column) + line[(column + 1) % columns]! * (place - column)
    return across(table[row]!) * (1 - down + row) + across(table[row + 1]!) * (down - row)
  }
  return {
    head,
    center,
    radius,
    crown,
    height: crown - joint('neck_02').y,
    skull: (direction: Vector3D) => read(skull, direction),
    bulk: (direction: Vector3D) => Math.max(read(bulk, direction), read(skull, direction)),
    // Where the skin is a little fuller than the smoothed skull. Capped so an ear does not lift the hair.
    swell: (direction: Vector3D) => clamp(read(raw, direction) - read(skull, direction), 0, 0.005),
    at: (direction: Vector3D, distance: number) => add3D(center, scale3D(direction, distance)),
  }
}

const around = 61,
  down = 11
/** Find the brim on the skull at this turn, since the radius changes with elevation. */
function capEdge(scalp: Scalp3D, turn: number, brimY?: number) {
  let low = hairline3D(turn)
  if (brimY === undefined) return low
  const height = (rise: number) => {
    const direction = facing3D(turn, rise)
    const radius = direction.y < 0 ? scalp.bulk(direction) + 0.001 : scalp.skull(direction)
    return scalp.center.y + direction.y * radius
  }
  if (height(low) >= brimY) return low
  let high = quarter - 1e-3
  for (let step = 0; step < 16; step++) {
    const middle = (low + high) / 2
    if (height(middle) < brimY) low = middle
    else high = middle
  }
  return high
}

/** A closed cap over the scalp that ends on the hairline, so no parting can show bare skin. */
export function cap3D(scalp: Scalp3D, lift: number, brimY?: number) {
  const points: Vector3D[] = [],
    coordinates: number[] = [],
    indices: number[] = []
  const edges = Array.from({ length: around }, (_, column) =>
    capEdge(scalp, (2 * Math.PI * column) / (around - 1), brimY),
  )
  for (let row = 0; row < down; row++)
    for (let column = 0; column < around; column++) {
      const turn = (2 * Math.PI * column) / (around - 1)
      // Crowd the rows towards the hairline, where the cap sinks into the skin.
      const rest = 1 - row / (down - 1)
      const share = 1 - rest * Math.sqrt(rest)
      const edge = edges[column]!
      const direction = facing3D(turn, quarter + (edge - quarter) * share)
      // The edge sinks into the skin and the body of the cap clears it.
      const height = lift * smooth((1 - share) / 0.08) - 0.0012 * smooth((share - 0.96) / 0.04)
      const point = scalp.at(direction, scalp.skull(direction) + scalp.swell(direction) + height)
      if (!row && brimY !== undefined) point.y = scalp.crown + lift
      points.push(point)
      const mirror = ((column / (around - 1)) * 4) % 2
      coordinates.push(
        0.02 + 0.96 * (mirror > 1 ? 2 - mirror : mirror),
        scalpBand + (1 - scalpBand) * (0.06 + 0.88 * share),
      )
      if (!row || !column) continue
      const d = row * around + column
      // Every column meets at the crown, so its row needs one triangle instead of two.
      if (row > 1) indices.push(d - around - 1, d, d - around)
      indices.push(d - around - 1, d - 1, d)
    }
  return { layer: 0, points, coordinates, indices }
}
