import {
  add3D,
  clamp,
  distance3D,
  dot,
  length3D,
  normalize3D,
  scale3D,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import { perpendicular } from '../../geometry/two-bone.ts'

function place(base: Vector3D, toward: Vector3D, length: number) {
  const offset = subtract3D(toward, base)
  return add3D(base, length3D(offset) ? scale3D(normalize3D(offset), length) : { x: length, y: 0, z: 0 })
}

// A straight chain can stall, especially near full extension. In the last pass leave
// a distance the remaining bones can span, keeping the bend as close as possible.
function reachable(
  base: Vector3D,
  next: Vector3D,
  target: Vector3D,
  length: number,
  remaining: number,
  longest: number,
) {
  const distance = distance3D(base, target)
  const radius = distance3D(next, target)
  const minimum = clamp(2 * longest - remaining, 0, remaining)
  const span = clamp(radius, minimum, remaining)
  if (radius === span || !distance || !length) return next
  const axis = normalize3D(subtract3D(target, base))
  const along = clamp((distance * distance + (length - span) * (length + span)) / (2 * distance), -length, length)
  const height = Math.sqrt((length - along) * (length + along))
  const offset = subtract3D(next, base)
  const bend = subtract3D(offset, scale3D(axis, dot(offset, axis)))
  const direction = length3D(bend) < 1e-10 ? perpendicular(axis) : normalize3D(bend)
  return add3D(base, add3D(scale3D(axis, along), scale3D(direction, height)))
}

export function fabrik(points: Vector3D[], lengths: number[], target: Vector3D, iterations = 8) {
  const root = points[0]!
  const total = lengths.reduce((sum, length) => sum + length, 0)
  if (distance3D(root, target) >= total) {
    let along = 0
    for (const [index, length] of lengths.entries()) {
      along += length
      points[index + 1] = place(root, target, along)
    }
    return
  }
  const longest: number[] = []
  for (let index = lengths.length - 1; index >= 0; index--)
    longest[index] = clamp(lengths[index]!, longest[index + 1] ?? 0, Infinity)
  let previous = Infinity
  for (let passesLeft = iterations; passesLeft > 0; passesLeft--) {
    points[lengths.length] = target
    for (let index = lengths.length - 1; index >= 0; index--)
      points[index] = place(points[index + 1]!, points[index]!, lengths[index]!)
    points[0] = root
    let remaining = total
    for (const [index, length] of lengths.entries()) {
      const base = points[index]!
      const next = place(base, points[index + 1]!, length)
      remaining -= length
      points[index + 1] =
        passesLeft === 1 ? reachable(base, next, target, length, remaining, longest[index + 1] ?? 0) : next
    }
    const error = distance3D(points[lengths.length]!, target)
    if (error < 1e-6) break
    if (error === previous && passesLeft > 2) passesLeft = 2
    previous = error
  }
}
