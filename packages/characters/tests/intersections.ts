import type { shapeBody } from '../src/author.ts'
import { skin } from './poses.ts'
type Body = ReturnType<typeof shapeBody>
const cell = (value: number) => Math.floor(value * 40)
export function intersections(body: Body, transforms: number[], slope: number) {
  const points = skin(body, transforms).map(({ x, y, z }) => ({ x: x + slope * z, y, z }))
  // Each bin holds the sideways extent and first index of every triangle that reaches its height.
  const bins = new Map<number, { left: number; right: number; i: number }[]>()

  for (let i = 0; i < body.indices.length; i += 3) {
    const corners = body.indices.slice(i, i + 3).map((index) => points[index]!)
    const ys = corners.map(({ y }) => cell(y)),
      xs = corners.map(({ x }) => x)
    const face = { left: Math.min(...xs), right: Math.max(...xs), i }
    for (let j = Math.min(...ys); j <= Math.max(...ys); j++) {
      if (!bins.has(j)) bins.set(j, [])
      bins.get(j)!.push(face)
    }
  }
  return (x: number, y: number, z: number) => {
    x += slope * z
    let ahead = 0,
      behind = 0
    for (const { left, right, i } of bins.get(cell(y)) ?? []) {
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
