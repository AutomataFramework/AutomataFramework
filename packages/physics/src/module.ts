import { addCameraTargetSource } from '@automataframework/3d/scene'
import { presentation, startPresentation } from './bodies/presentation.ts'
import { capsuleCameraTarget } from './movement/capsule.ts'
import { worldQuery3D } from './bodies/queries.ts'
import { z } from 'zod'
import {
  count,
  distance,
  supportFields,
  savedSteering,
  finishWalks,
  saveCharacters,
  loadCharacters,
  savedPhase,
  movementFiles,
} from './shared/characters.ts'
import { floatingSchema3D, movementKind3D, movement3D } from './world/movement.ts'
import { loadSnapshot, snapshot } from './shared/snapshot.ts'
import { removeBody3D, setShapeEnabled3D } from './bodies/bodies.ts'
import {
  action,
  pickViews,
  sceneActionParams,
  effectorForces,
  scale3D,
  ticksPerSecond,
  subjectName,
  group,
  sharedObject,
  type Module,
  type Simulation,
} from '@automataframework/core'
import type { PhysicsEngine3D } from './world/engine.ts'
import { physics3D, type PhysicsSettings3D } from './world/settings.ts'
import {
  liveWorld,
  type Character3D,
  type PhysicsSource,
  type Ragdoll,
  type WorldSnapshot,
  restoreWorld,
  saveWorld,
  startWorld,
  stepWorld,
  stopWorld,
} from './world/world.ts'
import { stepTouches, saveTouches, loadTouches, type TouchState } from './world/touches.ts'

const vector = z.object({ x: z.number(), y: z.number(), z: z.number() })
const character = z.object({
  distanceSinceStep: distance.exactOptional(),
  capsule: z.object({
    id: z.string(),
    stepPhase: distance.exactOptional(),
    floating: floatingSchema3D,
    ...supportFields,
    grounded: z.boolean(),
    steadyFrames: count,
    hits: count,
    ground: z.string().nullable(),
    slopeNormal3D: vector,
    facing3D: vector,
    landed: z
      .object({ tick: count, drop: distance, speed: distance, ground: z.string(), position3D: vector })
      .nullable(),
    motion: z
      .object({
        appeared: count,
        lastGround: count.nullable(),
        pressed: count.nullable(),
        extra: count,
        cut: z.boolean(),
        air: count,
        peak: z.number(),
        fall: distance,
        lean: z.object({ value: z.number(), velocity: z.number(), previousTarget: z.number().exactOptional() }),
        leanNormal3D: vector.exactOptional(),
        steering: savedSteering,
        turnTarget: z.number().nullable().exactOptional(),
        turnVelocity: z.number().exactOptional(),
        takeoff: z.number().exactOptional(),
        lastLandTick: count.nullable().exactOptional(),
        reach: distance,
      })
      .optional(),
  }),
})
const ragdoll = z.object({
  bodies: z.array(z.object({ bone: z.string(), name: z.string(), handle: z.number() })).min(1),
  joints: z.array(z.number()),
})
const savedWorld = snapshot.extend({
  ragdolls: z.array(z.tuple([z.string(), ragdoll])).optional(),
  characters: z.record(z.string(), character).optional(),
  movementFiles,
})
/** Captures the 3D world, contacts and character state for restoration. */
export type SavedPhysics3D = WorldSnapshot &
  TouchState & {
    format: 1
    ragdolls?: [string, Ragdoll][]
    characters?: Record<string, Character3D>
    movementFiles?: Record<string, string>
  }

function switchCollider(simulation: Simulation, { body, shape, enabled }: z.infer<typeof sceneActionParams.collider>) {
  setShapeEnabled3D(simulation, body, shape, enabled)
}
const collider = action({
  name: 'collider',
  label: 'Set collider',
  params: sceneActionParams.collider,
  run(simulation, params) {
    switchCollider(simulation, params)
    return 'done'
  },
  finish: switchCollider,
})

function tick(source: Simulation) {
  const forces = effectorForces(source, '3D', 'bodies')
  if (forces) {
    const live = liveWorld(source)
    for (const id of [...live.bodies.keys()].toSorted()) {
      const body = live.world.getRigidBody(live.bodies.get(id)!)
      if (!body.isDynamic()) continue
      const force = forces(body.translation(), body.linvel())
      if (force.x || force.y || force.z) body.applyImpulse(scale3D(force, 1 / ticksPerSecond), true)
    }
  }
  stepWorld(source)
  finishWalks(liveWorld(source))
  stepTouches(source)
}

function save(source: PhysicsSource): SavedPhysics3D {
  const live = liveWorld(source)
  return {
    format: 1,
    ...saveWorld(source),
    ...structuredClone(saveTouches(source)),
    ...(live.characters.size && saveCharacters(live)),
  }
}

/**
 * Creates a 3D physics module using a loaded engine.
 * @param engine - Initialised 3D engine.
 * @param settings - Provides physics settings for a simulation.
 */
export function physicsModule3D(
  engine: PhysicsEngine3D,
  settings: (simulation: Simulation) => PhysicsSettings3D = () => ({}),
): Module {
  function create(simulation: Simulation) {
    const { layers, gravity3D } = physics3D(settings(simulation))
    const owner = startWorld(simulation, engine, layers, gravity3D)
    try {
      const live = liveWorld(owner)
      const release = addCameraTargetSource(simulation, (current, subject) => {
        const name = subject.get(subjectName)?.name
        const capsule = name && live.characters.get(name)?.capsule
        return capsule ? capsuleCameraTarget(current, capsule) : undefined
      })
      const removePiece = Symbol.for('@automataframework/physics/removePiece')
      owner.parts.set(removePiece, (id: string) => {
        if (live.bodies.has(id)) removeBody3D(owner, id)
      })
      owner.parts.set(presentation, () => startPresentation(simulation, live))
      live.onStop = () => {
        owner.parts.delete(removePiece)
        owner.parts.delete(presentation)
        release()
      }
      return owner
    } catch (error) {
      stopWorld(owner)
      throw error
    }
  }
  const world = sharedObject('physics', {
    create,
    save: (own) => save(own),
    load(saved, simulation) {
      const own = create(simulation)
      try {
        loadSnapshot(saved, (value) => {
          const data = savedWorld.parse(value)
          const live = restoreWorld(own, data)
          for (const [id, record] of live.ragdolls) {
            if (
              record.bodies.some(
                ({ bone, name, handle }) => name !== JSON.stringify([id, bone]) || live.bodies.get(name) !== handle,
              ) ||
              record.joints.some((handle) => !live.world.getImpulseJoint(handle))
            )
              throw Error('Invalid ragdoll handles.')
          }
          loadTouches(own, data)
          loadCharacters(
            liveWorld(own),
            data,
            (entry) => entry.capsule.id,
            ({ capsule, distanceSinceStep }, file) => ({
              capsule: {
                ...capsule,
                stepPhase: savedPhase(
                  capsule.stepPhase,
                  distanceSinceStep,
                  () => movement3D(file ? simulation.content('movement3D', file) : {}).movement.stepDistance ?? 1.4,
                ),
              },
            }),
          )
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
      target
        .actions(collider)
        .kinds(movementKind3D)
        .shared(world)
        .systems({
          onPrepare: [
            group('ground picking', [
              (simulation, renderer) => {
                if (renderer.plan.moduleNames.includes('3d')) pickViews(renderer).query = worldQuery3D(simulation)
              },
            ]),
          ],
          onTick: [group('physics3D', [tick], { phase: 'physics' })],
        })
    },
  }
}
