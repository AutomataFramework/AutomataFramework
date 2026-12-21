import { add3D, subtract3D, dot3D, length3D, clamp, type Vector3D } from '@automataframework/core'

export type Particle3D = { position: Vector3D; previous: Vector3D; pinned: boolean }
export type Capsule3D = { start: Vector3D; end: Vector3D; radius: number }
export const scaled3D = ({ x, y, z }: Vector3D, scale: number) => ({ x: x * scale, y: y * scale, z: z * scale })
export function distanceConstraint3D(a: Particle3D, b: Particle3D, length: number, compliance: number) {
  let lambda = 0
  return (seconds: number, first: boolean) => {
    if (first) lambda = 0
    const delta = subtract3D(a.position, b.position)
    const distance = length3D(delta)
    if (!distance || (a.pinned && b.pinned)) return
    const alpha = compliance / (seconds * seconds)
    const change = (length - distance - alpha * lambda) / (Number(!a.pinned) + Number(!b.pinned) + alpha)
    lambda += change
    const correction = scaled3D(delta, change / distance)
    if (!a.pinned) add3D(a.position, correction, a.position)
    if (!b.pinned) subtract3D(b.position, correction, b.position)
  }
}
export function collide3D(position: Vector3D, { start, end, radius }: Capsule3D) {
  const axis = subtract3D(end, start)
  const relative = subtract3D(position, start)
  const along = clamp(dot3D(relative, axis) / (dot3D(axis, axis) || 1))
  const normal = subtract3D(relative, scaled3D(axis, along))
  const distance = length3D(normal)
  if (distance >= radius) return
  if (!distance) normal.x = 1
  add3D(position, scaled3D(normal, (radius - distance) / (distance || 1)), position)
}
