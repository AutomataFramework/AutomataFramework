import type { shapeBody3D } from '../src/author.ts'
import { skin } from './poses.ts'
type Body = ReturnType<typeof shapeBody3D>
const cell = (value: number) => Math.floor(value * 40)
export function intersections(body: Body, transforms: number[], slope: number) {
  const points = skin(body, transforms).map(({ x, y, z }) => ({ x: x + slope * z, y, z }))
  const bins = new Map<number, number[]>()

  for (let i = 0; i < body.indices.length; i += 3) {
    const ys = body.indices.slice(i, i + 3).map((index) => cell(points[index]!.y))
    for (let j = Math.min(...ys); j <= Math.max(...ys); j++) {
      if (!bins.has(j)) bins.set(j, [])
      bins.get(j)!.push(i)
    }
  }
  return (x: number, y: number, z: number) => {
    x += slope * z
    const hits: number[] = []
    for (const i of bins.get(cell(y)) ?? []) {
      const a = points[body.indices[i]!]!,
        b = points[body.indices[i + 1]!]!,
        c = points[body.indices[i + 2]!]!
      const det = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
      if (!det) continue
      const u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / det
      const v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / det
      if (u >= 0 && v >= 0 && u + v <= 1) hits.push(a.z + u * (b.z - a.z) + v * (c.z - a.z))
    }
    return (hits.filter((value) => value > z).length % 2) + (hits.filter((value) => value < z).length % 2)
  }
}
