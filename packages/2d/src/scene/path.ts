import {
  clamp,
  curveComponent,
  distance2D,
  kind,
  lerp2D,
  type ContentKind,
  type DeepReadonly,
  type ResourceUID,
  type Vector2D,
} from '@automataframework/core'
import { fileSchema, idShape, list, note, position2D, record } from './schema.ts'

/** Defines a straight or smooth route through 2D points. */
export type PathFile2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'path2D'
  closed?: boolean
  curve: 'straight' | 'smooth'
  points: readonly { id: string; position2D: Vector2D }[]
}

const schema = fileSchema<PathFile2D>(
  'path2D',
  {
    closed: { type: 'boolean', ...note({ label: 'Join the ends' }) },
    curve: { enum: ['straight', 'smooth'], ...note({ label: 'Curve' }) },
    points: {
      ...list(record({ id: idShape, position2D })),
      minItems: 2,
      ...note({ label: 'Points', control: 'path2D' }),
    },
  },
  ['curve', 'points'],
).refine(
  ({ points }) => new Set(points.map((point) => point.id)).size === points.length,
  'Give each point a different id.',
)

/** Validates 2D path content files. */
export const path2D: ContentKind<PathFile2D> = kind({
  name: 'path2D',
  format: 1,
  path: 'content/{id}.json',
  schema,
})

type Path = DeepReadonly<PathFile2D>
const lastPlace = (path: Path) => path.points.length - (path.closed ? 0 : 1)

/**
 * Point indices count from zero. A closed path ends one step beyond the last point, back at the first.
 * @param path - Path to sample.
 * @param at - Fractional point index along the path.
 */
export function pathPoint2D(path: Path, at: number): Vector2D {
  const { points, closed } = path
  const place = clamp(at, 0, lastPlace(path))
  const index = Math.floor(place)
  const fraction = place - index
  const start = points[index % points.length]!.position2D
  if (!fraction) return { ...start }
  const end = points[(index + 1) % points.length]!.position2D
  if (path.curve === 'straight') return lerp2D(start, end, fraction)

  const before = points[index - 1]?.position2D ?? (closed ? points.at(-1)!.position2D : start)
  const after = points[index + 2]?.position2D ?? (closed ? points[(index + 2) % points.length]!.position2D : end)
  return {
    x: curveComponent(before.x, start.x, end.x, after.x, fraction),
    y: curveComponent(before.y, start.y, end.y, after.y, fraction),
  }
}

/**
 * Length in pixels through `at`. Smooth segments use the rail's sixteen chords per segment.
 * @param path - Path to sample.
 * @param at - End index for the length measurement.
 */
export function pathLength2D(path: Path, at = lastPlace(path)): number {
  const limit = clamp(at, 0, lastPlace(path))
  const pieces = path.curve === 'straight' ? 1 : 16
  let start = path.points[0]!.position2D
  let length = 0
  for (let piece = 0; piece < limit * pieces; piece++) {
    const end = pathPoint2D(path, Math.min(limit, (piece + 1) / pieces))
    length += distance2D(start, end)
    start = end
  }
  return length
}
