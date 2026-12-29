import { add3D, cosine, cross, normalize3D, scale3D, sine } from '@automataframework/core'
import type { JointCollider } from '@automataframework/3d'
import type { shapeFace } from '../body/face.ts'
import { bodySupports, type Segment } from './support.ts'

const limbs = /^(clavicle|upperarm|lowerarm|thigh|calf)_[lr]$/

function capsule(segment: Segment, joint: number): JointCollider | undefined {
  const { axis, start } = segment
  const right = normalize3D(cross(axis, Math.abs(axis.y) < 0.8 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 }))
  const front = cross(axis, right)
  // The inner clavicle overlaps the chest. Cover the shoulder on its outer half.
  const shoulder = segment.joints[0].startsWith('clavicle_')
  const begin = shoulder ? segment.length / 2 : 0
  const rays = 8
  let radius = Infinity
  for (let ray = 0; ray < rays; ray++) {
    const angle = (2 * Math.PI * ray) / rays
    const direction = add3D(scale3D(right, cosine(angle)), scale3D(front, sine(angle)))
    for (let step = shoulder ? 4 : 0; step <= 8; step++) {
      const along = step / 8
      const reach = segment.reach(direction, along)
      if (reach > 0) radius = Math.min(radius, reach)
    }
  }
  // Inscribe the circle in the polygon formed by the shortest perpendicular rays.
  radius *= cosine(Math.PI / rays)
  if (shoulder) radius = Math.min(radius, (segment.length - begin) / 2)
  const span = segment.inset(radius, begin)
  if (!span) return
  function point(distance: number): [number, number, number] {
    const { x, y, z } = add3D(start, scale3D(axis, distance))
    return [x, y, z]
  }
  return { shape: 'capsule', joint, radius: span.radius, offset3D: point(span.from), tail3D: point(span.to) }
}

/**
 * Fits joint-attached cloth capsules inside the torso and limbs in bind-pose model space.
 * @param body - Shaped figure whose rig supplies the joint indices.
 * @param supports - Convex supports already measured for this figure, if available.
 */
export function bodyColliders(body: ReturnType<typeof shapeFace>, supports = bodySupports(body)): JointCollider[] {
  return supports.flatMap((segment) => {
    const [name] = segment.joints
    if (!limbs.test(name) && !['pelvis', 'spine_02', 'spine_04'].includes(name)) return []
    const joint = body.rig.joints.findIndex((entry) => entry.name === name)
    if (joint < 0) return []
    const fitted = capsule(segment, joint)
    return fitted ? [fitted] : []
  })
}
