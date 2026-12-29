import { setShapeEnabled2D } from '../bodies-2d/bodies.ts'
import {
  doorChanged,
  effectorForces,
  scale2D,
  ticksPerSecond,
  type Module,
  type Simulation,
  group,
  sharedObject,
  Events,
  observe,
} from '@automataframework/core'
import { z } from 'zod'
import { type PhysicsSource, loadSnapshot, snapshot } from '../shared/snapshot.ts'
import {
  type PhysicsEngine2D,
  liveWorld2D,
  startWorld2D,
  stopWorld2D,
  stepWorld2D,
  restoreWorld2D,
  saveWorld2D,
} from '../world-2d/world.ts'
import { type PhysicsSettings2D, physicsComponents2D, physicsKinds2D } from '../world-2d/settings.ts'
import { activeScene, addSceneBodies2D, reloadScene } from './scene.ts'
import {
  count,
  distance,
  supportFields,
  savedSteering,
  saveCharacters,
  loadCharacters,
  savedPhase,
  movementFiles,
} from '../shared/characters.ts'
import { movement2D, movementSchema2D, type FloatingCapsule2D } from '../world-2d/movement.ts'

const vector = z.object({ x: z.number(), y: z.number() })
const character = z.object({
  id: z.string(),
  mode: movementSchema2D.shape.mode,
  floating: movementSchema2D.shape.floating,
  jump: z.object({ lastGround: count.nullable(), pressed: count.nullable(), airJumps: count, cut: z.boolean() }),
  air: z.object({ ticks: count, peak: z.number(), fallSpeed: distance, takeoff: z.number().exactOptional() }),
  lastLandTick: count.exactOptional(),
  steering: savedSteering,
  crushedTicks: count,
  ...supportFields,
  grounded: z.boolean(),
  steadyFrames: count,
  hits: count,
  ground: z.string().nullable(),
  slopeNormal2D: vector,
  facing2D: vector,
  standingOn: z.string().nullable(),
  dropUntil: count,
  appeared: count,
  distanceSinceStep: distance.exactOptional(),
  stepPhase: distance.exactOptional(),
  landed: z.object({ tick: count, drop: distance, speed: distance, ground: z.string(), position2D: vector }).nullable(),
})
const base = snapshot.extend({ format: z.literal(1), oneWay: z.array(z.string()) })
const savedWorld = base.extend({ characters: z.record(z.string(), character).optional(), movementFiles })
/** Captures a 2D physics world for restoration. */
export type SavedPhysics2D = z.output<typeof base> & {
  characters?: Record<string, FloatingCapsule2D>
  movementFiles?: Record<string, string>
}

function applyForces(simulation: Simulation) {
  const forces = effectorForces(simulation, '2D', 'bodies')
  if (!forces) return
  const live = liveWorld2D(simulation)
  for (const id of [...live.bodies.keys()].toSorted()) {
    const body = live.world.getRigidBody(live.bodies.get(id)!)
    if (!body.isDynamic()) continue
    const force = forces(scale2D(body.translation(), live.pixelsPerMetre), body.linvel())
    if (force.x || force.y) body.applyImpulse(scale2D(force, 1 / ticksPerSecond), true)
  }
}

function save(source: PhysicsSource): SavedPhysics2D {
  const live = liveWorld2D(source)
  return {
    format: 1,
    ...saveWorld2D(source),
    ...structuredClone(live.overlaps),
    oneWay: [...live.oneWay].toSorted(),
    ...(live.characters.size && saveCharacters(live)),
  }
}

/**
 * Creates a 2D physics module using a loaded engine.
 * @param engine - Initialised 2D engine.
 * @param settings - Provides physics settings for a simulation.
 */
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
          loadCharacters(
            liveWorld2D(own),
            data,
            (item) => item.id,
            ({ distanceSinceStep, ...capsule }, file) => ({
              ...capsule,
              stepPhase: savedPhase(
                capsule.stepPhase,
                distanceSinceStep,
                () =>
                  movement2D(file ? simulation.content('movement2D', file) : {}).movement.stepDistance ??
                  1.4 * liveWorld2D(own).pixelsPerMetre,
              ),
            }),
          )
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
        .kinds(physicsKinds2D.physics2D, physicsKinds2D.movement2D)
        .shared(world)
        .observers(
          observe(Events.contentReloaded, reloadScene),
          observe(doorChanged, (simulation, { id, open }) => {
            const live = liveWorld2D(simulation)
            const handle = live.bodies.get(id)
            if (handle === undefined) return
            const colliderCount = live.world.getRigidBody(handle).numColliders()
            for (let index = 0; index < colliderCount; index++) setShapeEnabled2D(simulation, id, index, !open)
          }),
        )
        .systems({
          onStart: [
            (simulation) => {
              const scene = activeScene(simulation)
              if (scene) addSceneBodies2D(simulation, scene)
            },
          ],
          onTick: [group('physics2D', [applyForces, stepWorld2D], { phase: 'physics' })],
        })
    },
  }
}
