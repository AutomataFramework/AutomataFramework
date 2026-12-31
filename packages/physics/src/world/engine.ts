import Rapier from '@dimforge/rapier3d-deterministic-compat'

export const { JointData, RevoluteImpulseJoint } = Rapier

const count = Symbol('live worlds')
/** Tracks the worlds owned by an initialised 3D physics engine. */
export type PhysicsEngine3D = { [count]: number }

/** Initialises the spatial physics backend and returns its engine handle. */
export async function loadPhysics3D(): Promise<PhysicsEngine3D> {
  await Rapier.init()
  return { [count]: 0 }
}

export function countWorld(engine: PhysicsEngine3D, change: 1 | -1) {
  engine[count] += change
}

/**
 * Reports the number of 3D physics worlds.
 * @param engine - Engine whose worlds to count.
 */
export const physicsStats3D = (engine: PhysicsEngine3D) => ({ worlds: engine[count] })
