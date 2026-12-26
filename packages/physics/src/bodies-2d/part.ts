import { setShapeEnabled2D } from './bodies.ts'
import {
  doorChanged,
  type Module,
  type Simulation,
  group,
  sharedObject,
  Events,
  observe,
} from '@automataframework/core'
import { z } from 'zod'
import { type PhysicsSource, loadSnapshot, saveSnapshot, snapshot } from '../shared/snapshot.ts'
import {
  type PhysicsEngine2D,
  liveWorld2D,
  startWorld2D,
  stopWorld2D,
  stepWorld2D,
  restoreWorld2D,
} from '../world-2d/world.ts'
import { type PhysicsSettings2D, physicsComponents2D, physicsKinds2D } from '../world-2d/settings.ts'
import { activeScene, addSceneBodies2D, reloadScene } from './scene.ts'

const savedWorld = snapshot.extend({ format: z.literal(1), oneWay: z.array(z.string()) })
export type SavedPhysics2D = z.output<typeof savedWorld>

function save(source: PhysicsSource): SavedPhysics2D {
  const live = liveWorld2D(source)
  return {
    format: 1,
    ...saveSnapshot(live),
    ...structuredClone(live.overlaps),
    oneWay: [...live.oneWay].toSorted(),
  }
}

export function physicsModule2D(
  engine: PhysicsEngine2D,
  settings: (simulation: Simulation) => PhysicsSettings2D = () => ({}),
): Module {
  function create(simulation: Simulation) {
    return startWorld2D(simulation, engine, settings(simulation))
  }
  const world = sharedObject('physics2D', {
    create,
    save,
    load(saved, simulation) {
      const own = create(simulation)
      try {
        const scene = activeScene(simulation)
        if (scene) addSceneBodies2D(simulation, scene)
        loadSnapshot(saved, (value) => {
          const data = savedWorld.parse(value)
          if (data.oneWay.some((key) => !Object.hasOwn(data.colliders, key))) throw Error('Invalid one-way shape.')
          restoreWorld2D(own, data)
        })
        return own
      } catch (error) {
        stopWorld2D(own)
        throw error
      }
    },
    stop: stopWorld2D,
  })
  return {
    name: 'physics2D',
    offers: { components2D: physicsComponents2D },
    build(target) {
      target
        .kinds(physicsKinds2D.physics2D)
        .shared(world)
        .observers(
          observe(Events.contentReloaded, reloadScene),
          observe(doorChanged, (simulation, { id, open }) => {
            const live = liveWorld2D(simulation)
            const handle = live.bodies.get(id)
            if (handle === undefined) return
            const count = live.world.getRigidBody(handle).numColliders()
            for (let index = 0; index < count; index++) setShapeEnabled2D(simulation, id, index, !open)
          }),
        )
        .systems({
          onStart: [
            (simulation) => {
              const scene = activeScene(simulation)
              if (scene) addSceneBodies2D(simulation, scene)
            },
          ],
          onTick: [group('physics2D', [stepWorld2D], { phase: 'physics' })],
        })
    },
  }
}
