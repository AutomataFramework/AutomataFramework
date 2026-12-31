import { createSimulationHost, type Simulation, type Vector3D, type Quaternion } from '@automataframework/core'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { startWorld, liveWorld, stepWorld, stopWorld, type LiveWorld } from '../world/world.ts'
import { secondsPerStep } from '../world/units.ts'
import { addBody3D, bodyPosition3D, bodyRotation3D, removeBody3D } from './bodies.ts'

export const presentation = Symbol.for('@automataframework/physics/presentation')

function copyFixed(source: LiveWorld, target: LiveWorld) {
  const fixed: Rapier.RigidBody[] = []
  target.world.forEachRigidBody((body) => {
    if (body.isFixed()) fixed.push(body)
  })
  for (const body of fixed) target.world.removeRigidBody(body)
  source.world.forEachRigidBody((body) => {
    if (!body.isFixed()) return
    const { x, y, z } = body.translation()
    const copy = target.world.createRigidBody(
      Rapier.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(body.rotation()),
    )
    for (let index = 0; index < body.numColliders(); index++) {
      const collider = body.collider(index)
      if (!collider.isEnabled() || collider.isSensor()) continue
      const offset = collider.translationWrtParent()!
      const shape = new Rapier.ColliderDesc(collider.shape)
        .setTranslation(offset.x, offset.y, offset.z)
        .setRotation(collider.rotationWrtParent()!)
        .setCollisionGroups(collider.collisionGroups())
        .setFriction(collider.friction())
        .setRestitution(collider.restitution())
      target.world.createCollider(shape, copy)
    }
  })
}

export function startPresentation(simulation: Simulation, source: LiveWorld) {
  const owner = createSimulationHost('loose parts')
  const { engine, layers, world } = source
  startWorld({ simulation, owner }, engine, layers, { ...world.gravity })
  let revision = -1
  function sync() {
    if (revision === source.staticRevision) return
    copyFixed(source, liveWorld(owner))
    revision = source.staticRevision
  }
  function stop() {
    stopWorld(owner)
    owner.destroy()
  }
  try {
    sync()
    return {
      secondsPerStep,
      sync,
      stop,
      step: () => stepWorld(owner),
      spawn(id: string, position3D: Vector3D, rotation3D: Quaternion, radius: number) {
        addBody3D(owner, id, { type: 'rigidbody', shapes: [{ shape: 'sphere', radius }] }, position3D, rotation3D)
      },
      pose: (id: string) => ({ position3D: bodyPosition3D(owner, id), rotation3D: bodyRotation3D(owner, id) }),
      remove: (id: string) => removeBody3D(owner, id),
    }
  } catch (error) {
    stop()
    throw error
  }
}
