import { boneNames, humanJoints, type Rig } from '@automataframework/3d/scene'
import { length3D, normalize3D, normalizeQuaternion, scale3D } from '@automataframework/core'
import type { RagdollBone3D, RagdollJoint3D } from './schema.ts'

const canonical = boneNames()

function jointFor(bone: string): RagdollJoint3D {
  const key = canonical(bone)
  const hinge = Object.entries(humanJoints).some(
    ([role, name]) => /Lower(Leg|Arm)$/.test(role) && (key === role || key === canonical(name)),
  )
  if (!hinge) return { type: 'ball' }
  return { type: 'hinge', axis3D: { x: 1, y: 0, z: 0 }, limits: { min: 0, max: 145 } }
}

/**
 * Fits a capsule along each selected rest bone and connects it to its nearest selected ancestor.
 * @param rig - Rest skeleton.
 * @param joints - Bone names in creation order.
 */
export function ragdollBones(rig: Rig, joints: readonly string[]): RagdollBone3D[] {
  const selected = new Set(joints)
  if (selected.size !== joints.length) throw Error('Choose each ragdoll bone once.')
  return joints.map((bone) => {
    const index = rig.joints.findIndex((item) => item.name === bone)
    const entry = rig.joints[index]
    if (!entry) throw Error('Unknown ragdoll bone ' + bone)
    let parent = rig.joints[entry.parent]
    while (parent && !selected.has(parent.name)) parent = rig.joints[parent.parent]
    const child = rig.joints.find((item) => item.parent === index && length3D(item.position3D))
    const offset = child?.position3D ?? entry.position3D
    const height = length3D(offset) || 0.1
    const { x, y, z } = normalize3D(offset)
    const rotation3D = y < -0.999999 ? { x: 1, y: 0, z: 0, w: 0 } : normalizeQuaternion({ x: z, y: 0, z: -x, w: 1 + y })
    return {
      bone,
      ...(parent && { parent: parent.name, joint: jointFor(bone) }),
      mass: height * 5,
      shape: { id: 'bone', shape: 'capsule', height, radius: height / 6, position3D: scale3D(offset, 0.5), rotation3D },
    }
  })
}
