import { add3D, scale3D, type Vector3D } from '@automataframework/core'
import { compose, transform } from '@automataframework/3d/scene'
import { point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'

export function cardStrip(indices: number[], start: number, rows: number, columns: number) {
  for (let row = 1; row < rows; row++)
    for (let column = 1; column < columns; column++) {
      const end = start + row * columns + column
      const above = end - columns
      indices.push(above - 1, end, above, above - 1, end - 1, end)
    }
}

// Project the painted lid onto the front of the reference face. The same barycentric
// coordinates on the sculpted triangle carry the lashes through changes of eye shape.
function lidPoint(body: BodyMesh, x: number, y: number) {
  const { reference } = body.faceFrame
  let front = -Infinity
  let point: Vector3D | undefined
  for (let i = 0; i < body.indices.length; i += 3) {
    const a = 3 * body.indices[i]!,
      b = 3 * body.indices[i + 1]!,
      c = 3 * body.indices[i + 2]!
    const u = reference[b]! - reference[a]!,
      v = reference[b + 1]! - reference[a + 1]!
    const w = reference[c]! - reference[a]!,
      h = reference[c + 1]! - reference[a + 1]!
    const area = u * h - v * w
    if (!area) continue
    const dx = x - reference[a]!,
      dy = y - reference[a + 1]!
    const second = (dx * h - dy * w) / area,
      third = (dy * u - dx * v) / area
    const first = 1 - second - third
    if (first < 0 || second < 0 || third < 0) continue
    const depth = first * reference[a + 2]! + second * reference[b + 2]! + third * reference[c + 2]!
    if (depth <= front) continue
    front = depth
    const corner = (offset: number, weight: number) => scale3D(point3D(body.positions, offset), weight)
    point = add3D(corner(a, first), add3D(corner(b, second), corner(c, third)))
  }
  return point
}

export function lashes3D(
  body: BodyMesh,
  append: (point: Vector3D, normal: Vector3D, u: number, v: number) => void,
  finish: (rows: number, columns: number) => void,
) {
  const { centre, nose, eye } = body.landmarks
  const { opening, curve } = body.skinPaint.lid
  const { headScale, turn } = body.faceFrame
  const rotation = compose({ x: 0, y: 0, z: 0 }, turn)
  const forward = transform(rotation, { x: 0, y: 0, z: 1 }, 0)
  const columns = 9
  for (const side of [-1, 1])
    for (const lid of [1, -1]) {
      const roots = Array.from({ length: columns }, (_, column) => {
        const offset = (column - 4) * 6
        const height = nose + eye + 3 + lid * (opening - curve * offset ** 2)
        return lidPoint(body, (centre + side * (43 + offset)) / 1000, height / 1000)
      })
      if (roots.some((root) => !root)) continue
      for (const row of [0, 1])
        for (const [column, root] of roots.entries()) {
          const u = column / (columns - 1)
          const length = row * (lid > 0 ? 0.006 : 0.003) * (0.25 + 3 * u * (1 - u))
          const lift = transform(rotation, { x: side * u * length, y: lid * length, z: 0.001 + length * 0.6 }, 0)
          append(add3D(root!, scale3D(lift, headScale)), forward, u, row)
        }
      finish(2, columns)
    }
}
