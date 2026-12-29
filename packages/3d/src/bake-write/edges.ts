import { add3D, clamp, dot, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { Border } from '../bake/surface/sampling.ts'

type Edge = Border[number] & { rank: number }
const cell = (value: number) => Math.floor(value / 0.06)
const key = (x: number, y: number, z: number) => (x * 4096 + y) * 4096 + z

export function overlayEdges() {
  const cells = new Map<number, Edge[]>()
  const large: Edge[] = []
  return {
    add(border: Border, rank: number) {
      for (const edge of border) {
        const entry = { ...edge, rank }
        const end = add3D(edge.start, scale3D(edge.tangent, edge.length))
        const bounds = (axis: keyof Vector3D) =>
          [
            cell(edge.start[axis] < end[axis] ? edge.start[axis] : end[axis]) - 1,
            cell(edge.start[axis] > end[axis] ? edge.start[axis] : end[axis]) + 1,
          ] as const
        const [left, right] = bounds('x'),
          [bottom, top] = bounds('y'),
          [back, front] = bounds('z')
        // Large authored edges should not allocate one entry per cell of
        // their entire bounding box.
        if (
          (right - left + 1) * (top - bottom + 1) * (front - back + 1) > 512 ||
          ![left, right, bottom, top, back, front].every(Number.isSafeInteger)
        ) {
          large.push(entry)
          continue
        }
        for (let x = left; x <= right; x++)
          for (let y = bottom; y <= top; y++)
            for (let z = back; z <= front; z++) {
              const id = key(x, y, z)
              const bucket = cells.get(id)
              if (bucket) bucket.push(entry)
              else cells.set(id, [entry])
            }
      }
    },
    radius(point: Vector3D, normal: Vector3D, rank: number, size: number, samePanel: boolean) {
      const near = cells.get(key(cell(point.x), cell(point.y), cell(point.z)))
      if (!near && !large.length) return size
      let limit = size * size
      for (const edge of large.length ? large.concat(near ?? []) : near!) {
        if (samePanel ? edge.rank !== rank : edge.rank <= rank) continue
        const offset = subtract3D(edge.start, point)
        const along = clamp(-dot(offset, edge.tangent), 0, edge.length)
        const delta = add3D(offset, scale3D(edge.tangent, along))
        const depth = dot(delta, normal)
        if (depth <= -0.03 || depth > 0.06) continue
        limit = clamp(dot(delta, delta) - depth * depth, 0, limit)
      }
      // Keep enough overlap for a bent sleeve to cover its lining.
      const minimum = samePanel ? size / 2 : clamp(size, 0, 0.0032)
      return clamp(Math.sqrt(limit), minimum, size)
    },
  }
}
