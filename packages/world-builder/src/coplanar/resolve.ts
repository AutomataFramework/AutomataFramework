import { cross, dot, length3D, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import { coverage, hasArea, stitch, type Polygon } from './find.ts'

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

  const cuts = new Map<Vector3D, Surface>()
  const partitioned = spans.map((span) => {
    const winners = faces.filter((face) => face.id < span.id)
    const triangles: Polygon[] = []
    const offset = scale3D(span.normal, 0.001)
    function emit(polygon: Polygon, recess: boolean) {
      for (let index = 2; index < polygon.length; index++) {
        const triangle = [polygon[0]!, polygon[index - 1]!, polygon[index]!]
        if (!hasArea(triangle.map((vertex) => vertex.point))) continue
        triangles.push(
          recess ? triangle.map(({ point, u, v }) => ({ point: subtract3D(point, offset), u, v })) : triangle,
        )
      }
    }
    for (let start = 0; start < span.points.length; start += 3) {
      const triangle = span.points.slice(start, start + 3).map((point, index) => ({
        point,
        u: span.uv[(start + index) * 2]!,
        v: span.uv[(start + index) * 2 + 1]!,
      }))
      const { remaining, covered } = coverage(triangle, span.normal, winners)
      if (!remaining.length) continue
      if (!covered.length) {
        triangles.push(triangle)
        continue
      }
      for (const polygon of remaining) {
        for (const vertex of polygon) if (!triangle.includes(vertex)) cuts.set(vertex.point, span)
        emit(polygon, false)
      }
      for (const polygon of covered) emit(polygon, true)
    }
    return { span, triangles }
  })

  return partitioned.flatMap(({ span, triangles }) => {
    if (!triangles.length) return []
    const points: Vector3D[] = []
    const uv: number[] = []
    const shared = []
    for (const [point, source] of cuts) {
      if (source === span || Math.abs(dot(span.normal, source.normal)) < 1 - 1e-8) shared.push(point)
    }
    for (const triangle of triangles) {
      for (const part of stitch(triangle, shared)) {
        for (const { point, u, v } of part) {
          points.push(point)
          uv.push(u, v)
        }
      }
    }
    return [{ ...span, points, uv }]
  })
}
