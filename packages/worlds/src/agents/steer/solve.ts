import { clamp, type Vector3D } from '@automataframework/core'
import type { Plane } from './planes.ts'

// A violated plane moves the optimum onto its boundary. Clip that line to the speed disk
// and every earlier constraint, then project the wish onto the remaining interval.
function boundary(planes: Plane[], index: number, wish: Vector3D, most: number) {
  const { x, z, limit } = planes[index]!
  const span = most * most - limit * limit
  if (span < 0) return
  let high = Math.sqrt(span)
  let low = -high
  for (let previous = 0; previous < index; previous++) {
    const plane = planes[previous]!
    const room = plane.limit - limit * (plane.x * x + plane.z * z)
    const slope = plane.z * x - plane.x * z
    if (slope > 0) high = clamp(room / slope, -Infinity, high)
    else if (slope < 0) low = clamp(room / slope, low, Infinity)
    else if (room < 0) return
    if (low > high) return
  }
  const along = clamp(wish.z * x - wish.x * z, low, high)
  return { x: x * limit - z * along, y: 0, z: z * limit + x * along }
}

export function solve(planes: Plane[], wish: Vector3D, most: number) {
  const speed = Math.sqrt(wish.x * wish.x + wish.z * wish.z)
  const scale = speed > most ? most / speed : 1
  let velocity = { x: wish.x * scale, y: 0, z: wish.z * scale }
  for (const [index, plane] of planes.entries()) {
    if (plane.x * velocity.x + plane.z * velocity.z <= plane.limit) continue
    // Infeasible constraints keep the solution for obstacles and nearer neighbours.
    const next = boundary(planes, index, wish, most)
    if (!next) return velocity
    velocity = next
  }
  return velocity
}
