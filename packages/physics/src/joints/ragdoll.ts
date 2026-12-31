import { compose, transform, type BonePose3D } from '@automataframework/3d/scene'
import { subtract3D, type Vector3D } from '@automataframework/core'
import { addBody3D, removeBody3D } from '../bodies/bodies.ts'
import type { Ragdoll } from '../world/world.ts'
import { addJoint3D, removeJoint3D, resolveWorld, type LiveWorld } from './joints.ts'
import type { RagdollBone3D } from './schema.ts'

function anchor(parent: BonePose3D, child: BonePose3D) {
  const { x, y, z, w } = parent.rotation
  const inverse = compose({ x: 0, y: 0, z: 0 }, { x: -x, y: -y, z: -z, w })
  const point = transform(inverse, subtract3D(child.position3D, parent.position3D))
  return { x: point.x, y: point.y, z: point.z }
}

/**
 * Starts a ragdoll at the sampled world transforms of its bones.
 * @param world - Live physics world.
 * @param id - Unique ragdoll name.
 * @param bones - Shapes, masses and connections.
 * @param pose - Clip pose before presentation adjustments.
 * @param push3D - Initial impulse on the root.
 */
export function startRagdoll3D(
  world: LiveWorld,
  id: string,
  bones: readonly RagdollBone3D[],
  pose: readonly BonePose3D[],
  push3D?: Vector3D,
): void {
  const live = resolveWorld(world)
  if (!id || live.ragdolls.has(id)) throw Error('Choose an unused ragdoll id.')
  const poses = new Map(pose.map((item) => [item.bone, item]))
  const names = new Map(bones.map(({ bone }) => [bone, JSON.stringify([id, bone])]))
  if (!bones.length || names.size !== bones.length) throw Error('Supply distinct ragdoll bones.')
  const record: Ragdoll = { bodies: [], joints: [] }
  live.ragdolls.set(id, record)
  try {
    for (const { bone, shape, mass, parent } of bones) {
      const start = poses.get(bone)
      if (!start || !bone) throw Error('Supply a pose for bone ' + bone)
      if (!Number.isFinite(mass) || mass <= 0) throw Error('Supply a positive bone mass.')
      const name = names.get(bone)!
      addBody3D(live.owner, name, { type: 'rigidbody', shapes: [shape] }, start.position3D, start.rotation)
      const handle = live.bodies.get(name)!
      record.bodies.push({ bone, name, handle })
      const body = live.world.getRigidBody(handle)
      body.collider(0).setMass(mass)
      body.recomputeMassPropertiesFromColliders()
      if (!parent && push3D) body.applyImpulse(push3D, true)
    }
    for (const { bone, parent, joint } of bones) {
      if (parent === undefined) continue
      const from = names.get(parent)
      if (!from) throw Error('Missing parent bone ' + parent)
      const handle = addJoint3D(live, {
        ...(joint ?? { type: 'ball' }),
        from,
        to: names.get(bone)!,
        anchorFrom3D: anchor(poses.get(parent)!, poses.get(bone)!),
        anchorTo3D: { x: 0, y: 0, z: 0 },
      })
      record.joints.push(handle)
    }
  } catch (error) {
    stopRagdoll3D(live, id)
    throw error
  }
}

/**
 * Reads world transforms in creation order, or an empty list after removal.
 * @param world - Live physics world.
 * @param id - Ragdoll name.
 */
export function readRagdoll3D(world: LiveWorld, id: string): readonly BonePose3D[] {
  const live = resolveWorld(world)
  return (live.ragdolls.get(id)?.bodies ?? []).map(({ bone, handle }) => {
    const body = live.world.getRigidBody(handle)
    return { bone, position3D: { ...body.translation() }, rotation: { ...body.rotation() } }
  })
}

/**
 * Removes a ragdoll's joints and bodies.
 * @param world - Live physics world.
 * @param id - Ragdoll name.
 */
export function stopRagdoll3D(world: LiveWorld, id: string): void {
  const live = resolveWorld(world)
  const record = live.ragdolls.get(id)
  if (!record) return
  for (const joint of record.joints) removeJoint3D(live, joint)
  for (const { name } of record.bodies) removeBody3D(live.owner, name)
  live.ragdolls.delete(id)
}
