import Rapier from '@dimforge/rapier3d-deterministic-compat'

const count = Symbol('live worlds')
export type PhysicsEngine3D = { [count]: number }

export async function loadPhysics3D(): Promise<PhysicsEngine3D> {
  await Rapier.init()
  return { [count]: 0 }
}

export function countWorld(engine: PhysicsEngine3D, change: 1 | -1) {
  engine[count] += change
}

export const physicsStats3D = (engine: PhysicsEngine3D) => ({ worlds: engine[count] })
