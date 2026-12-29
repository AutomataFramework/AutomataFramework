import { clamp, type Vector3D } from '@automataframework/core'
type Particle3D = { position: Vector3D; pinned: boolean }
export type Capsule3D = { start: Vector3D; end: Vector3D; radius: number }
export function distanceConstraint3D(a: Particle3D, b: Particle3D, length: number, compliance: number) {
  let lambda = 0
  return (seconds: number, first: boolean) => {
    if (first) lambda = 0
    const x = a.position.x - b.position.x,
      y = a.position.y - b.position.y,
      z = a.position.z - b.position.z
    const distance = Math.sqrt(x * x + y * y + z * z)
    if (!distance || (a.pinned && b.pinned)) return
    const alpha = compliance / (seconds * seconds)
    const change = (length - distance - alpha * lambda) / (Number(!a.pinned) + Number(!b.pinned) + alpha)
    lambda += change
    const factor = change / distance
    if (!a.pinned) {
      a.position.x += x * factor
      a.position.y += y * factor
      a.position.z += z * factor
    }
    if (!b.pinned) {
      b.position.x -= x * factor
      b.position.y -= y * factor
      b.position.z -= z * factor
    }
  }
}
export function collide3D(position: Vector3D, { start, end, radius }: Capsule3D) {
  const dx = end.x - start.x,
    dy = end.y - start.y,
    dz = end.z - start.z
  const x = position.x - start.x,
    y = position.y - start.y,
    z = position.z - start.z
  const along = clamp((x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz || 1))
  const nx = x - dx * along,
    ny = y - dy * along,
    nz = z - dz * along
  const distance = Math.sqrt(nx * nx + ny * ny + nz * nz)
  if (distance >= radius) return
  const factor = (radius - distance) / (distance || 1)
  position.x += (distance ? nx : 1) * factor
  position.y += ny * factor
  position.z += nz * factor
}
