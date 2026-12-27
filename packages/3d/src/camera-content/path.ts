import {
  clamp,
  curveComponent,
  distance3D,
  dot,
  envelope,
  field,
  kind,
  lerp,
  scale3D,
  subtract3D,
  type ContentKind,
  type DeepReadonly,
  type ResourceUID,
  type Vector3D,
} from '@automataframework/core'
import { z } from 'zod'
import { id, notes, vector } from '../prefabs/shapes.ts'

/** Defines an open or closed route through 3D points. */
export type PathFile3D = {
  format: 1
  id: string
  uid?: ResourceUID | undefined
  kind: 'path3D'
  closed?: boolean | undefined
  curve: 'straight' | 'smooth'
  points: readonly { id: string; position3D: Vector3D }[]
}

/** Validates 3D path content files. */
export const path3D: ContentKind<PathFile3D> = kind<PathFile3D>({
  name: 'path3D',
  format: 1,
  path: 'content/{id}.json',
  schema: z
    .strictObject({
      ...envelope('path3D', 1, id),
      closed: field(z.boolean().optional(), { label: 'Join the ends' }),
      curve: field(z.enum(['straight', 'smooth']), { label: 'Curve' }),
      points: z
        .array(z.strictObject({ id: field(id, { label: 'Point' }), position3D: field(vector, notes.position3D) }))
        .min(2),
    })
    .refine(
      ({ points }) => new Set(points.map((point) => point.id)).size === points.length,
      'Give each point a different id.',
    ),
})

export type Path = DeepReadonly<PathFile3D>
export const lastPlace = (path: Path) => path.points.length - (path.closed ? 0 : 1)

/**
 * Samples the 3D position at a fractional path index.
 * @param path - Path to sample.
 * @param at - Fractional point index along the path.
 */
export function pathPoint3D(path: Path, at: number): Vector3D {
  const { points, closed } = path
  const point = (index: number) =>
    points[closed ? (index + points.length) % points.length : clamp(index, 0, points.length - 1)]!.position3D
  const place = clamp(at, 0, lastPlace(path))
  const index = Math.floor(place)
  const share = place - index
  const start = point(index)
  if (!share) return { ...start }
  const end = point(index + 1)
  const value = (axis: keyof Vector3D) =>
    path.curve === 'straight'
      ? lerp(start[axis], end[axis], share)
      : curveComponent(point(index - 1)[axis], start[axis], end[axis], point(index + 2)[axis], share)
  return { x: value('x'), y: value('y'), z: value('z') }
}

export function chords(
  path: Path,
  at: number,
  visit: (start: Vector3D, end: Vector3D, place: number, step: number) => void,
) {
  const limit = clamp(at, 0, lastPlace(path))
  const step = path.curve === 'smooth' ? 1 / 16 : 1
  let start = path.points[0]!.position3D
  for (let place = 0; place < limit; place += step) {
    const end = pathPoint3D(path, Math.min(place + step, limit))
    visit(start, end, place, step)
    start = end
  }
}
/**
 * Measures distance along a 3D path up to a point index.
 * @param path - Path to sample.
 * @param at - End index for the measurement.
 */
export function pathLength3D(path: Path, at = lastPlace(path)): number {
  let length = 0
  chords(path, at, (start, end) => {
    length += distance3D(start, end)
  })
  return length
}
/**
 * Finds the fractional path index closest to a world point.
 * @param path - Path to sample.
 * @param point3D - World position to project.
 */
export function nearestOnPath(path: Path, point3D: Vector3D): number {
  let best = Infinity
  let along = 0
  chords(path, lastPlace(path), (start, end, place, step) => {
    const span = subtract3D(end, start)
    const delta = subtract3D(point3D, start)
    const squared = dot(span, span)
    const share = squared ? clamp(dot(delta, span) / squared, 0, 1) : 0
    const distance = distance3D(delta, scale3D(span, share))
    if (distance < best) {
      best = distance
      along = place + share * step
    }
  })
  return along
}
