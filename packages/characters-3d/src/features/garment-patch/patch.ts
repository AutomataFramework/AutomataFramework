import { add3D, clamp, cross3D, length3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { mix3D } from '../cloth-tube/tube.ts'
import { scaled3D } from '../secondary/particle.ts'

export type Weave3D = 'plain' | 'canvas' | 'twill' | 'knit' | 'leather' | 'metal' | 'rubber'
/** A line drawn on a patch in its square, from one point to another. */
export type Mark3D = { from: readonly [number, number]; to: readonly [number, number]; stitched: boolean }
export type Paint3D = {
  weave: Weave3D
  colour: (u: number, v: number) => string
  /** Light added by folds and contact, from about −1 to 1. */
  relief?: (u: number, v: number) => number
  marks?: Mark3D[]
}
/**
 * A grid of `nu` by `nv` vertices with its own rectangle in the atlas. Sizes are in metres. `columns` and `rows` place
 * each line of vertices in the rectangle, evenly when absent.
 */
export type Patch3D = {
  name?: string
  nu: number
  nv: number
  width: number
  height: number
  columns?: number[]
  rows?: number[]
  detail: number
  paint: Paint3D
}
export type Bound3D = { point: Vector3D; normal: Vector3D; joints: [number, number][] }
export type PatchMesh3D = { patch: Patch3D; vertices: Bound3D[]; indices: number[] }

export function gridIndices3D(nu: number, nv: number, start = 0, flip = false) {
  const indices: number[] = []
  for (let v = 1; v < nv; v++)
    for (let u = 1; u < nu; u++) {
      const d = start + v * nu + u
      const [a, b, c] = [d - nu - 1, d - nu, d - 1]
      if (flip) indices.push(a, d, b, a, c, d)
      else indices.push(a, b, d, a, d, c)
    }
  return indices
}

export function blend3D(entries: [Bound3D, number][]): Bound3D {
  const point = { x: 0, y: 0, z: 0 },
    normal = { x: 0, y: 0, z: 0 }
  const sums = new Map<number, number>()
  for (const [vertex, share] of entries) {
    add3D(point, scaled3D(vertex.point, share), point)
    add3D(normal, scaled3D(vertex.normal, share), normal)
    for (const [joint, weight] of vertex.joints) sums.set(joint, (sums.get(joint) ?? 0) + weight * share)
  }
  const joints = [...sums].toSorted((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4)
  const total = joints.reduce((sum, [, weight]) => sum + weight, 0)
  return { point, normal: normalize3D(normal), joints: joints.map(([joint, weight]) => [joint, weight / total]) }
}

export type Cloth3D = ReturnType<typeof cloth3D>
/** Read a finished panel at any place in its square, so trims follow its shape and joints. */
export function cloth3D(nu: number, nv: number, vertices: Bound3D[]) {
  const distance = (a: number, b: number) => length3D(subtract3D(vertices[a]!.point, vertices[b]!.point))
  let width = 0,
    height = 0
  for (let v = 0; v < nv; v++) for (let u = 1; u < nu; u++) width += distance(v * nu + u, v * nu + u - 1) / nv
  for (let u = 0; u < nu; u++) for (let v = 1; v < nv; v++) height += distance(v * nu + u, v * nu + u - nu) / nu
  function at(u: number, v: number, lift = 0): Bound3D {
    const across = clamp(u) * (nu - 1),
      down = clamp(v) * (nv - 1)
    const left = Math.min(Math.floor(across), nu - 2),
      top = Math.min(Math.floor(down), nv - 2)
    const [x, y] = [across - left, down - top]
    const corner = (right: number, below: number) => vertices[(top + below) * nu + left + right]!
    const result = blend3D([
      [corner(0, 0), (1 - x) * (1 - y)],
      [corner(1, 0), x * (1 - y)],
      [corner(0, 1), (1 - x) * y],
      [corner(1, 1), x * y],
    ])
    return { ...result, point: add3D(result.point, scaled3D(result.normal, lift)) }
  }
  return { nu, nv, vertices, width, height, at }
}

// The first and last entries repeat, for the border that folds under.
const steps = (count: number) => [0, ...Array.from({ length: count }, (_, i) => i / (count - 1)), 1]
const framed = (lines: number[]) => lines.map((share, i) => (i && i < lines.length - 1 ? 0.04 + 0.92 * share : share))
/** Turn distances along a line into shares of its length. */
export const shares3D = (lengths: number[]) => {
  const total = lengths.reduce((sum, length) => sum + length, 0)
  let at = 0
  return [0, ...lengths.map((length) => (at += length) / total)]
}

const bevel = 0.0012
/**
 * Lay a raised piece on a panel. `shape` maps the piece's square to metres from its centre, across and down.
 * Its border folds under so the piece keeps a visible thickness.
 */
export function applique3D(
  cloth: Cloth3D,
  at: readonly [number, number],
  [across, down]: readonly [number, number],
  lift: number,
  paint: Paint3D,
  {
    nu = 7,
    nv = 7,
    tilt = 0,
    detail = 1.4,
    shape = (a: number, b: number): [number, number] => [(a - 0.5) * across, (b - 0.5) * down],
  }: {
    nu?: number
    nv?: number
    tilt?: number
    detail?: number
    shape?: (a: number, b: number) => [number, number]
  } = {},
): PatchMesh3D {
  const columns = steps(nu),
    rows = steps(nv)
  const vertices: Bound3D[] = []
  for (const [row, b] of rows.entries())
    for (const [column, a] of columns.entries()) {
      const [x, y] = shape(a, b)
      const under = !row || !column || row === rows.length - 1 || column === columns.length - 1
      vertices.push(
        cloth.at(at[0] + (x - y * tilt) / cloth.width, at[1] + (y + x * tilt) / cloth.height, under ? -bevel : lift),
      )
    }
  const size = { nu: columns.length, nv: rows.length }
  return {
    patch: { ...size, columns: framed(columns), rows: framed(rows), width: across, height: down, detail, paint },
    vertices,
    indices: gridIndices3D(size.nu, size.nv, 0, facing(vertices, size.nu)),
  }
}
/** Whether a grid winds against its own normals. */
export function facing(vertices: Bound3D[], nu: number) {
  const middle = nu * Math.floor(vertices.length / nu / 2) + (nu >> 1)
  const a = vertices[middle]!,
    across = subtract3D(vertices[middle - 1]!.point, a.point),
    up = subtract3D(vertices[middle - nu]!.point, a.point)
  const { x, y, z } = cross3D(up, across)
  return x * a.normal.x + y * a.normal.y + z * a.normal.z > 0
}

/** Sweep a profile along a line of places. `profile` rows are metres along the cloth and metres off it. */
export function sweep3D(
  line: Bound3D[],
  tangents: Vector3D[],
  profile: readonly (readonly [number, number])[],
  paint: Paint3D,
  detail = 1.2,
): PatchMesh3D {
  const vertices = profile.flatMap(([along, off]) =>
    line.map((place, i): Bound3D => ({
      ...place,
      point: add3D(add3D(place.point, scaled3D(tangents[i]!, along)), scaled3D(place.normal, off)),
    })),
  )
  let width = 0
  for (let i = 1; i < line.length; i++) width += length3D(subtract3D(line[i]!.point, line[i - 1]!.point))
  const spans = profile
    .slice(1)
    .map(([along, off], i) => Math.sqrt((along - profile[i]![0]) ** 2 + (off - profile[i]![1]) ** 2))
  const height = spans.reduce((sum, span) => sum + span, 0)
  const nu = line.length
  return {
    patch: { nu, nv: profile.length, rows: shares3D(spans), width, height, detail, paint },
    vertices,
    indices: gridIndices3D(nu, profile.length, 0, facing(vertices, nu)),
  }
}
export const between3D = (a: Bound3D, b: Bound3D, share: number) => ({
  ...blend3D([
    [a, 1 - share],
    [b, share],
  ]),
  point: mix3D(a.point, b.point, share),
})
