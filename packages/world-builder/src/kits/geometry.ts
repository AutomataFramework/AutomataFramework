import type { Mitres } from './trim.ts'
import { shapes } from '@automataframework/3d/scene'
export { shapes }
export type Point3D = [number, number, number]
type Face = [Point3D, Point3D, Point3D]
/** Specifies a geometric primitive and its dimensions. */
export type Primitive = {
  shape: (typeof shapes)[number]
  size3D: Point3D
  profile?: number[]
  thickness?: number
  count?: number
  segments?: number
}

function rectangle(x: number, y: number, z: number): Point3D[] {
  return [
    [-x, -y, z],
    [x, -y, z],
    [x, y, z],
    [-x, y, z],
  ]
}
function circle(x: number, y: number, z: number, count: number): Point3D[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i * 2 * Math.PI) / count
    return [x * Math.fround(Math.cos(angle)), y * Math.fround(Math.sin(angle)), z]
  })
}
/** Constructs geometry for the requested primitive shape. */
export function primitive({ shape, size3D, profile, thickness, count = 4, segments = 16 }: Primitive) {
  return cutPrimitive({
    shape,
    size3D,
    count,
    segments,
    ...(profile && { profile }),
    ...(thickness !== undefined && { thickness }),
  })
}

export function cutPrimitive(
  { shape, size3D, profile, thickness, count = 4, segments = 16 }: Primitive,
  cuts?: Mitres,
) {
  const [width, height, length] = size3D
  const x = width / 2,
    y = height / 2,
    z = length / 2
  const faces: Face[] = []
  if (!size3D.every((n) => Number.isFinite(n) && n > 0)) throw Error('Give each dimension a positive length.')
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 64 ||
    !Number.isInteger(segments) ||
    segments < 3 ||
    segments > 64
  )
    throw Error('Use 1 to 64 copies and 3 to 64 sides.')
  function cap(loop: Point3D[], front: boolean) {
    const points = front ? loop : loop.toReversed()
    for (let i = 2; i < points.length; i++) faces.push([points[0]!, points[i - 1]!, points[i]!])
  }
  function bridge(back: Point3D[], front: Point3D[]) {
    for (let i = 0; i < back.length; i++) {
      const j = (i + 1) % back.length
      faces.push([back[i]!, back[j]!, front[j]!], [back[i]!, front[j]!, front[i]!])
    }
  }
  function solid(...loops: Point3D[][]) {
    cap(loops[0]!, false)
    for (let i = 1; i < loops.length; i++) bridge(loops[i - 1]!, loops[i]!)
    cap(loops.at(-1)!, true)
  }
  function inset(limit: number) {
    const value = thickness ?? limit * 0.25
    if (!(value > 0 && value < limit)) throw Error('Thickness must leave an opening.')
    return value
  }
  switch (shape) {
    case 'box':
      solid(rectangle(x, y, -z), rectangle(x, y, z))
      break
    case 'beveledBox': {
      const t = inset(Math.min(x, y, z))
      function section(depth: number, offset: number): Point3D[] {
        const a = x - offset,
          b = y - offset
        const left = -x + (cuts?.start === undefined ? t : (depth + z) * cuts.start)
        const right = x - (cuts?.end === undefined ? t : (depth + z) * cuts.end)
        if (left >= right) throw Error('The trim is too deep for this span.')
        const loop: Point3D[] = [
          [left, -b, depth],
          [right, -b, depth],
        ]
        if (cuts?.end === undefined) loop.push([a, -y + t, depth], [a, y - t, depth])
        loop.push([right, b, depth], [left, b, depth])
        if (cuts?.start === undefined) loop.push([-a, y - t, depth], [-a, -y + t, depth])
        return loop
      }
      solid(section(-z, t * 0.5), section(-z + t, 0), section(z - t, 0), section(z, t * 0.5))
      break
    }
    case 'frame':
    case 'panelWithHole':
    case 'ring':
    case 'tube': {
      const t = inset(Math.min(x, y))
      const loop = shape === 'frame' || shape === 'panelWithHole' ? rectangle : circle
      const back = loop(x, y, -z, segments),
        front = loop(x, y, z, segments)
      const innerBack = loop(x - t, y - t, -z, segments),
        innerFront = loop(x - t, y - t, z, segments)
      bridge(back, front)
      bridge(front, innerFront)
      bridge(innerFront, innerBack)
      bridge(innerBack, back)
      break
    }
    case 'prism':
      solid(circle(x, y, -z, segments), circle(x, y, z, segments))
      break
    case 'lathe': {
      const radii = profile ?? [0.6, 1, 0.6]
      if (radii.length < 2 || radii.length > 64 || !radii.every((r) => r > 0 && r <= 1))
        throw Error('Give the lathe 2 to 64 positive radius fractions up to one.')
      solid(
        ...radii.map((radius, index) =>
          circle(radius * x, radius * y, z * ((2 * index) / (radii.length - 1) - 1), segments),
        ),
      )
      break
    }
    case 'wedge':
      solid(rectangle(x, y, -z).slice(0, 3), rectangle(x, y, z).slice(0, 3))
      break
    case 'louverBank':
      for (let i = 0; i < count; i++) {
        const centre = ((2 * i + 1 - count) * y) / count
        const slat = (side: number) =>
          rectangle(x, (0.45 * y) / count, z * side).map(([a, b, c]): Point3D => [
            a,
            centre + b + (side * 0.4 * y) / count,
            c,
          ])
        solid(slat(-1), slat(1))
      }
      break
    case 'fasteners':
      for (let i = 0; i < count; i++) {
        const bolt = (side: number) =>
          circle((0.8 * x) / count, y, z * side, 6).map(([a, b, c]): Point3D => [
            a + ((2 * i + 1 - count) * x) / count,
            b,
            c,
          ])
        solid(bolt(-1), bolt(1))
      }
  }
  return faces
}
