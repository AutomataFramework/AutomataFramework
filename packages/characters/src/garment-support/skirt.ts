import { add3D, cosine, scale3D, sine, type Vector3D } from '@automataframework/core'
import { convexHull } from './hull.ts'
import type { Segment } from './support.ts'

/** A single envelope across both thighs keeps the cloth out of the gap between them. */
export function skirtSupport(supports: readonly Segment[], pelvis: Vector3D, ankle: number) {
  const vertices = supports
    .filter(({ joints: [name] }) => /^(pelvis|thigh_|calf_)/.test(name))
    .flatMap((segment) => segment.points)
  return convexHull(['pelvis', 'ankles'], pelvis, { ...pelvis, y: ankle }, vertices)
}

export function ring(support: Segment, center: Vector3D, turn: number, ease: number) {
  const angle = 2 * Math.PI * turn
  const ray = { x: sine(angle), y: 0, z: cosine(angle) }
  return add3D(center, scale3D(ray, support.cast(center, ray) + ease))
}
