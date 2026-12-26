import type { SimulationHost, Vector3D } from '@automataframework/core'
import {
  type PhysicsSource,
  type WorldSnapshot,
  type Handles,
  physicsHost,
  saveSnapshot,
  restoreSnapshot,
} from '../shared/snapshot.ts'
export type { PhysicsSource, WorldSnapshot } from '../shared/snapshot.ts'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { type PhysicsEngine3D, countWorld } from './engine.ts'
import { gravity3D, secondsPerStep } from './units.ts'
export type LiveWorld = Handles & {
  engine: PhysicsEngine3D
  world: Rapier.World
  layers: string[]
}
const key = Symbol('physics3D')
function slot(source: PhysicsSource) {
  const own = physicsHost(source)
  return own as SimulationHost & { [key]?: LiveWorld }
}

export function liveWorld(source: PhysicsSource): LiveWorld {
  const live = slot(source)[key]
  if (!live) throw new Error("Physics has not started. Add physicsModule3D(engine) to the game's modules.")
  return live
}

export function startWorld(
  source: PhysicsSource,
  engine: PhysicsEngine3D,
  layers: string[],
  gravity: Vector3D = gravity3D(),
) {
  const own = slot(source)
  const world = new Rapier.World(gravity)
  world.timestep = secondsPerStep
  if (own[key]) freeWorld(own[key])
  own[key] = { engine, world, layers, bodies: new Map(), colliders: new Map(), grounds: new Map() }
  countWorld(engine, 1)
}

function freeWorld(live: LiveWorld) {
  live.world.free()
  countWorld(live.engine, -1)
}

export function stopWorld(source: PhysicsSource) {
  const live = slot(source)[key]
  if (live) freeWorld(live)
  delete slot(source)[key]
}

export function stepWorld(source: PhysicsSource) {
  const live = liveWorld(source)
  live.world.step()
  delete live.saved
}

export function saveWorld(source: PhysicsSource) {
  return saveSnapshot(liveWorld(source))
}
export function restoreWorld(source: PhysicsSource, saved: WorldSnapshot) {
  const live = liveWorld(source)
  restoreSnapshot(
    live,
    saved,
    (bytes) => live.world.serializationPipeline.raw.deserializeAll(bytes),
    Rapier.World.fromRaw,
  )
}
