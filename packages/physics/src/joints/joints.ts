import { length3D, multiplyQuaternions, normalize3D } from '@automataframework/core'
import { JointData, RevoluteImpulseJoint } from '../world/engine.ts'
import { liveWorld, type PhysicsSource, type LiveWorld as PhysicsWorld } from '../world/world.ts'
import { jointSchema3D, type JointDescription3D, type JointHandle3D } from './schema.ts'

export type LiveWorld = PhysicsWorld | PhysicsSource
export const resolveWorld = (world: LiveWorld) => ('ragdolls' in world ? world : liveWorld(world))
const radians = Math.PI / 180

function body(live: PhysicsWorld, id: string) {
  const handle = live.bodies.get(id)
  if (handle === undefined) throw Error('Add body "' + id + '" before connecting it.')
  return live.world.getRigidBody(handle)
}

/**
 * Connects two bodies and wakes them.
 * @param world - World containing both bodies.
 * @param joint - Anchors and allowed motion.
 */
export function addJoint3D(world: LiveWorld, joint: JointDescription3D): JointHandle3D {
  const live = resolveWorld(world)
  const data = jointSchema3D.parse(joint)
  const { from, to, anchorFrom3D, anchorTo3D } = data
  if (from === to) throw Error('Connect two different bodies.')
  const first = body(live, from)
  const second = body(live, to)
  function description() {
    if (data.type === 'ball') return JointData.spherical(anchorFrom3D, anchorTo3D)
    if (data.type === 'fixed') {
      const { x, y, z, w } = first.rotation()
      const relative = multiplyQuaternions({ x: -x, y: -y, z: -z, w }, second.rotation())
      return JointData.fixed(anchorFrom3D, relative, anchorTo3D, { x: 0, y: 0, z: 0, w: 1 })
    }
    if (!length3D(data.axis3D)) throw Error('Choose a nonzero hinge axis.')
    if (data.limits && data.limits.min > data.limits.max) throw Error('Put the lower hinge limit first.')
    return JointData.revolute(anchorFrom3D, anchorTo3D, normalize3D(data.axis3D))
  }
  const created = live.world.createImpulseJoint(description(), first, second, true)
  if (data.type === 'hinge' && data.limits && created instanceof RevoluteImpulseJoint)
    created.setLimits(data.limits.min * radians, data.limits.max * radians)
  delete live.saved
  return created.handle
}

/**
 * Releases a joint without removing either body.
 * @param world - World containing the joint.
 * @param joint - Handle returned by addJoint3D.
 */
export function removeJoint3D(world: LiveWorld, joint: JointHandle3D): void {
  const live = resolveWorld(world)
  const current = live.world.getImpulseJoint(joint)
  if (current) live.world.removeImpulseJoint(current, true)
  delete live.saved
}
