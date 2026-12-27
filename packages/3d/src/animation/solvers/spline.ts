import { add3D, clamp, distance3D, dot, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import { chords, lastPlace, type Path } from '../../camera-content/path.ts'

export function spline(points: Vector3D[], lengths: number[], path: Path) {
  const route = [path.points[0]!.position3D]
  chords(path, lastPlace(path), (start, end) => {
    if (distance3D(start, end)) route.push(end)
  })
  if (route.length === 1) return
  let segment = 1
  points[0] = route[0]!
  for (const [index, length] of lengths.entries()) {
    const base = points[index]!
    if (!length) {
      points[index + 1] = base
      continue
    }
    // Walk forward in arc order to the first intersection with the bone's
    // sphere. Sampling exactly one arc length ahead would shorten a bend.
    let visited = 0
    while (segment < route.length && distance3D(base, route[segment]!) < length) {
      segment++
      if (path.closed && segment === route.length && ++visited === 1) segment = 1
    }
    // Continue along the final tangent when the path runs out.
    const end = clamp(segment, 1, route.length - 1)
    const start = route[end - 1]!
    const direction = normalize3D(subtract3D(route[end]!, start))
    const offset = subtract3D(base, start)
    const along = dot(direction, offset)
    const squared = length * length - dot(offset, offset) + along * along
    points[index + 1] = add3D(start, scale3D(direction, along + Math.sqrt(clamp(squared, 0, Infinity))))
  }
}
