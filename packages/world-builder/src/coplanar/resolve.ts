import { cross, length3D, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import { coverage, hasArea } from './find.ts'

type Span = { id: string; points: Vector3D[]; normal: Vector3D; uv: number[] }

export type StaticPiece = { id: string; meshes: readonly Float32Array[] }

function placedFaces({ id, meshes }: StaticPiece) {
  return meshes.flatMap((mesh) => {
    const point = (index: number) => ({ x: mesh[index]!, y: mesh[index + 1]!, z: mesh[index + 2]! })
    const faces = []
    for (let start = 0; start < mesh.length; start += 9) {
      const a = point(start),
        b = point(start + 3),
        c = point(start + 6)
      const normal = normalize3D(cross(subtract3D(b, a), subtract3D(c, a)))
      faces.push({ id, normal, points: [a, b, c] })
    }
    return faces
  })
}

export function resolveCoplanar<Surface extends Span>(
  spans: Surface[],
  pieces: readonly StaticPiece[] = [],
): Surface[] {
  const faces = spans
    .flatMap(({ id, points, normal }) =>
      Array.from({ length: points.length / 3 }, (_, index) => ({
        id,
        normal,
        points: points.slice(index * 3, index * 3 + 3),
      })),
    )
    .concat(pieces.flatMap(placedFaces))
    .filter(({ normal, points }) => length3D(normal) >= 0.5 && hasArea(points))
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
