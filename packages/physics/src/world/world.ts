import type { Vector3D } from '@automataframework/core'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { roster } from '../shared/characters.ts'
import { worldRegistry } from '../shared/world-registry.ts'
import { countWorld } from './engine.ts'
import { gravity3D } from './units.ts'
import type { FloatingCapsule3D } from './movement.ts'
export type { PhysicsSource, WorldSnapshot } from '../shared/snapshot.ts'

export type Character3D = { capsule: FloatingCapsule3D; distanceSinceStep: number }
const registry = worldRegistry('physics3D', {
  missing: "Physics has not started. Add physicsModule3D(engine) to the game's modules.",
  create: (layers: string[], gravity: Vector3D = gravity3D()) => ({
    layers,
    worldGravity: gravity.y,
    world: new Rapier.World(gravity),
  }),
  roster: roster<Character3D>,
  count: countWorld,
  deserialize: (world, data) => world.serializationPipeline.raw.deserializeAll(data),
  fromRaw: Rapier.World.fromRaw,
})
export const {
  live: liveWorld,
  start: startWorld,
  stop: stopWorld,
  step: stepWorld,
  save: saveWorld,
  restore: restoreWorld,
} = registry
export type LiveWorld = ReturnType<typeof liveWorld>
