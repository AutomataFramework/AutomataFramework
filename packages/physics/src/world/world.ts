import type { Vector3D } from '@automataframework/core'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { roster } from '../shared/characters.ts'
import { worldRegistry } from '../shared/world-registry.ts'
import { countWorld } from './engine.ts'
import { gravity3D } from './units.ts'
import type { FloatingCapsule3D } from './movement.ts'
import type { PhysicsSource, WorldSnapshot } from '../shared/snapshot.ts'
export type { PhysicsSource, WorldSnapshot }

export type Character3D = { capsule: FloatingCapsule3D }
export type Ragdoll = { bodies: { bone: string; name: string; handle: number }[]; joints: number[] }
const registry = worldRegistry('physics3D', {
  missing: "Physics has not started. Add physicsModule3D(engine) to the game's modules.",
  create: (layers: string[], gravity: Vector3D = gravity3D()) => ({
    layers,
    staticRevision: 0,
    ragdolls: new Map<string, Ragdoll>(),
    worldGravity: gravity.y,
    world: new Rapier.World(gravity),
  }),
  roster: roster<Character3D>,
  count: countWorld,
  deserialize: (world, data) => world.serializationPipeline.raw.deserializeAll(data),
  fromRaw: Rapier.World.fromRaw,
})
export const { live: liveWorld, start: startWorld, stop: stopWorld, step: stepWorld } = registry
export type LiveWorld = ReturnType<typeof liveWorld>

export function saveWorld(source: PhysicsSource) {
  const { ragdolls } = liveWorld(source)
  return { ...registry.save(source), ...(ragdolls.size && { ragdolls: structuredClone([...ragdolls]) }) }
}
export function restoreWorld(
  source: PhysicsSource,
  saved: WorldSnapshot & { ragdolls?: [string, Ragdoll][] | undefined },
) {
  const live = registry.restore(source, saved)
  live.ragdolls = new Map(structuredClone(saved.ragdolls))
  return live
}
