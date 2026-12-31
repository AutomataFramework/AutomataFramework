import { createSimulationHost, type Simulation, type Vector3D, type Quaternion } from '@automataframework/core'
import { startWorld, liveWorld, stepWorld, stopWorld, type LiveWorld } from '../world/world.ts'
import { secondsPerStep } from '../world/units.ts'
import { addBody3D, bodyPosition3D, bodyRotation3D, copyFixed, removeBody3D } from './bodies.ts'

export const presentation = Symbol.for('@automataframework/physics/presentation')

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
