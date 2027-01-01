import { scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import { coverage } from './find.ts'

type Span = { id: string; points: Vector3D[]; normal: Vector3D; uv: number[] }

export function resolveCoplanar<Surface extends Span>(spans: Surface[]): Surface[] {
  const faces = spans
    .flatMap(({ id, points, normal }) =>
      Array.from({ length: points.length / 3 }, (_, index) => ({
        id,
        normal,
        points: points.slice(index * 3, index * 3 + 3),
      })),
    )
    .toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

  return spans.flatMap((span) => {
    const winners = faces.filter((face) => face.id < span.id)
    if (!winners.length) return [span]
    const points: Vector3D[] = []
    const uv: number[] = []
    const normal = span.normal
    const offset = scale3D(normal, 0.001)
    for (let start = 0; start < span.points.length; start += 3) {
      const triangle = span.points.slice(start, start + 3)
      const result = coverage({ points: triangle, normal }, winners)
      if (result === 'covered') continue
      for (const point of triangle) points.push(result === 'partial' ? subtract3D(point, offset) : point)
      uv.push(...span.uv.slice(start * 2, start * 2 + 6))
    }
    return points.length ? [{ ...span, points, uv }] : []
  })
}
