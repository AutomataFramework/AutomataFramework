import { clamp, cross3D, dot3D, subtract3D, type Vector3D } from '@automataframework/core'

const cell = (y: number) => Math.floor(y * 20)
/** Metres from a point to the nearest of these triangles, searched up to 5 centimetres above and below it. */
export function distanceTo(points: Vector3D[], indices: number[]) {
  const bins = new Map<number, number[]>()
  for (let i = 0; i < indices.length; i += 3) {
    const heights = indices.slice(i, i + 3).map((index) => points[index]!.y)
    for (let k = cell(Math.min(...heights)) - 1; k <= cell(Math.max(...heights)) + 1; k++) {
      if (!bins.has(k)) bins.set(k, [])
      bins.get(k)!.push(i)
    }
  }
  return (point: Vector3D) => {
    let best = Infinity
    for (const i of bins.get(cell(point.y)) ?? []) {
      const a = points[indices[i]!]!,
        b = points[indices[i + 1]!]!,
        c = points[indices[i + 2]!]!
      const ab = subtract3D(b, a),
        ac = subtract3D(c, a),
        ap = subtract3D(point, a)
      const normal = cross3D(ab, ac),
        area = dot3D(normal, normal)
      const height = dot3D(normal, ap)
      if (height * height >= area * best) continue
      const u = dot3D(cross3D(ap, ac), normal),
        v = dot3D(cross3D(ab, ap), normal)
      if (area && u >= 0 && v >= 0 && u + v <= area) best = (height * height) / area
      else
        for (const [start, end] of [
          [a, b],
          [b, c],
          [c, a],
        ] as const) {
          const edge = subtract3D(end, start),
            offset = subtract3D(point, start)
          const t = clamp(dot3D(edge, offset) / (dot3D(edge, edge) || 1))
          const distance = (offset.x - t * edge.x) ** 2 + (offset.y - t * edge.y) ** 2 + (offset.z - t * edge.z) ** 2
          best = Math.min(best, distance)
        }
    }
    return Math.sqrt(best)
  }
}
