import { z } from 'zod'
import { count, distance, finishWalks, saveCharacters, loadCharacters, movementFiles } from '../shared/characters.ts'
import { liveWorld, type Character3D } from '../world/world.ts'
import { floatingSchema3D, movementSchema3D } from '../world/movement.ts'
import type { PhysicsSource } from '../world/world.ts'
import { snapshot } from '../shared/snapshot.ts'
import { kind, hostOf, group, sharedObject, type Module, type Simulation } from '@automataframework/core'
import type { PhysicsEngine3D } from '../world/engine.ts'
import { physics3D, type PhysicsSettings3D } from '../world/settings.ts'
import { type WorldSnapshot, restoreWorld, saveWorld, startWorld, stepWorld, stopWorld } from '../world/world.ts'
import { stepTouches, saveTouches, loadTouches, type TouchState } from '../world/touches.ts'

const movement = kind({ name: 'movement3D', format: 1, path: 'config/{id}.json', schema: movementSchema3D })
const vector = z.object({ x: z.number(), y: z.number(), z: z.number() })
const character = z.object({
  distanceSinceStep: distance,
  capsule: z.object({
    id: z.string(),
    floating: floatingSchema3D,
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
        lean: z.object({ value: z.number(), velocity: z.number() }),
        reach: distance,
      })
      .optional(),
  }),
})
const savedWorld = snapshot.extend({ characters: z.record(z.string(), character).optional(), movementFiles })
export type SavedPhysics3D = WorldSnapshot &
  TouchState & { format: 1; characters?: Record<string, Character3D>; movementFiles?: Record<string, string> }

function tick(source: PhysicsSource) {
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

function load(source: PhysicsSource, saved: unknown) {
  if (saved === null) return
  if (!saved || typeof saved !== 'object' || !('format' in saved) || saved.format !== 1)
    throw new Error('This is not a save this game can read.')
  try {
    const data = savedWorld.parse(saved)
    restoreWorld(source, data)
    loadTouches(source, data)
    loadCharacters(liveWorld(source), data, (entry) => entry.capsule.id)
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
      target
        .kinds(movement)
        .shared(world)
        .systems({ onTick: [group('physics3D', [tick], { phase: 'physics' })] })
    },
  }
}
