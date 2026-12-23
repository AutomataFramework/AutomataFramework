import type { PhysicsSource } from '../world/world.ts'
import { z } from 'zod'
import { hostOf, group, registerPart, sharedObject, type Module, type Simulation } from '@automataframework/core'
import type { PhysicsEngine3D } from '../world/engine.ts'
import { physics3D, type PhysicsSettings3D } from '../world/settings.ts'
import { type WorldSnapshot, restoreWorld, saveWorld, startWorld, stepWorld, stopWorld } from '../world/world.ts'
import { stepTouches, saveTouches, loadTouches, type TouchState } from '../world/touches.ts'

export type SavedPhysics3D = WorldSnapshot & TouchState & { format: 1 }

const handles = z.record(z.string(), z.number())
const snapshot = z.object({
  snapshot: z.string().min(1),
  inside: z.array(z.tuple([z.string(), z.string()])).default([]),
  touches: z
    .array(z.object({ area: z.string(), body: z.string(), phase: z.enum(['enter', 'stay', 'leave']) }))
    .default([]),
  bodies: handles,
  colliders: handles,
  grounds: z.record(z.string(), z.string()).default({}),
})

function tick(source: PhysicsSource) {
  stepWorld(source)
  stepTouches(source)
}

function save(source: PhysicsSource): SavedPhysics3D {
  return { format: 1, ...saveWorld(source), ...structuredClone(saveTouches(source)) }
}

function load(source: PhysicsSource, saved: unknown) {
  if (saved === null) return
  if (!saved || typeof saved !== 'object' || !('format' in saved) || saved.format !== 1)
    throw new Error('This is not a save this game can read.')
  try {
    const data = snapshot.parse(saved)
    restoreWorld(source, data)
    loadTouches(source, data)
  } catch {
    throw new Error('This save is damaged and cannot be read.')
  }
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
        load(own, saved)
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

/** Compatibility for callers that still start a world in Game.init. */
export function startPhysics3D(
  source: import('@automataframework/core').SimulationHost,
  engine: PhysicsEngine3D,
  settings: PhysicsSettings3D = {},
) {
  const { layers, gravity3D } = physics3D(settings)
  if (!startWorld(source, engine, layers, gravity3D)) return
  registerPart(source, {
    step: () => tick(source),
    save(state) {
      state.physics = save(source)
    },
    load(state) {
      load(source, state.physics)
    },
    stop: () => stopWorld(source),
  })
}
