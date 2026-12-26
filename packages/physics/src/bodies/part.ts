import type { PhysicsSource } from '../world/world.ts'
import { loadSnapshot, snapshot } from '../shared/snapshot.ts'
import { hostOf, group, sharedObject, type Module, type Simulation } from '@automataframework/core'
import type { PhysicsEngine3D } from '../world/engine.ts'
import { physics3D, type PhysicsSettings3D } from '../world/settings.ts'
import { type WorldSnapshot, restoreWorld, saveWorld, startWorld, stepWorld, stopWorld } from '../world/world.ts'
import { stepTouches, saveTouches, loadTouches, type TouchState } from '../world/touches.ts'

export type SavedPhysics3D = WorldSnapshot & TouchState & { format: 1 }

function tick(source: PhysicsSource) {
  stepWorld(source)
  stepTouches(source)
}

function save(source: PhysicsSource): SavedPhysics3D {
  return { format: 1, ...saveWorld(source), ...structuredClone(saveTouches(source)) }
}

export function physicsModule3D(
  engine: PhysicsEngine3D,
  settings: (simulation: Simulation) => PhysicsSettings3D = () => ({}),
): Module {
  function create(simulation: Simulation) {
    const { layers, gravity3D } = physics3D(settings(simulation))
    startWorld(simulation, engine, layers, gravity3D)
    return hostOf(simulation.state)
  }
  const world = sharedObject('physics', {
    create,
    save: (own) => save(own),
    load(saved, simulation) {
      const own = create(simulation)
      try {
        loadSnapshot(saved, (value) => {
          const data = snapshot.parse(value)
          restoreWorld(own, data)
          loadTouches(own, data)
        })
        return own
      } catch (error) {
        stopWorld(own)
        throw error
      }
    },
    stop: (own) => stopWorld(own),
  })
  return {
    name: 'physics3D',
    build(target) {
      target.shared(world).systems({ onTick: [group('physics3D', [tick], { phase: 'physics' })] })
    },
  }
}
