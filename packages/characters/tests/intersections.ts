import type { shapeBody } from '../src/author.ts'
import { skin } from './poses.ts'
type Body = ReturnType<typeof shapeBody>
const cell = (value: number) => Math.floor(value * 40)
export function intersections(body: Body, transforms: number[], slope: number) {
  const points = skin(body, transforms).map(({ x, y, z }) => ({ x: x + slope * z, y, z }))
  type Face = { left: number; right: number; i: number }
  const rows = new Map<number, Map<number, Face[]>>()
  for (let i = 0; i < body.indices.length; i += 3) {
    const a = points[body.indices[i]!]!,
      b = points[body.indices[i + 1]!]!,
      c = points[body.indices[i + 2]!]!
    const face = { left: Math.min(a.x, b.x, c.x), right: Math.max(a.x, b.x, c.x), i }
    const top = cell(Math.max(a.y, b.y, c.y))
    for (let row = cell(Math.min(a.y, b.y, c.y)); row <= top; row++) {
      const columns = rows.get(row) ?? new Map<number, Face[]>()
      rows.set(row, columns)
      for (let column = cell(face.left); column <= cell(face.right); column++) {
        const faces = columns.get(column)
        if (faces) faces.push(face)
        else columns.set(column, [face])
      }
    }
  }
  return (x: number, y: number, z: number) => {
    x += slope * z
    let ahead = 0,
      behind = 0
    for (const { left, right, i } of rows.get(cell(y))?.get(cell(x)) ?? []) {
      if (x < left || x > right) continue
      const a = points[body.indices[i]!]!,
        b = points[body.indices[i + 1]!]!,
        c = points[body.indices[i + 2]!]!
      const det = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
      if (!det) continue
      const u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / det
      const v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / det
      if (u < 0 || v < 0 || u + v > 1) continue
      const height = a.z + u * (b.z - a.z) + v * (c.z - a.z)
      if (height > z) ahead++
      if (height < z) behind++
    }
    return (ahead % 2) + (behind % 2)
  }
}
