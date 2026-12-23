import {
  type SimulationHost,
  type Simulation,
  type SimulationView,
  hostOf,
  type Vector3D,
} from '@automataframework/core'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { type PhysicsEngine3D, countWorld } from './engine.ts'
import { gravity3D, secondsPerStep } from './units.ts'
import { decodeSnapshot, encodeSnapshot } from './snapshot.ts'

export type WorldSnapshot = {
  snapshot: string
  bodies: Record<string, number>
  colliders: Record<string, number>
  grounds?: Record<string, string>
}

export type LiveWorld = {
  engine: PhysicsEngine3D
  world: Rapier.World
  layers: string[]
  bodies: Map<string, number>
  colliders: Map<string, number>
  grounds: Map<string, string>
  saved?: WorldSnapshot
}

const key = Symbol('physics3D')
export type PhysicsSource = Simulation | SimulationView | SimulationHost
function slot(source: PhysicsSource) {
  const own = 'state' in source ? hostOf(source.state) : source
  return own as SimulationHost & { [key]?: LiveWorld }
}

export function liveWorld(source: PhysicsSource): LiveWorld {
  const live = slot(source)[key]
  if (!live) throw new Error("Physics has not started. Call startPhysics3D(engine) in the game's init.")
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
  const first = !own[key]
  if (own[key]) freeWorld(own[key])
  own[key] = { engine, world, layers, bodies: new Map(), colliders: new Map(), grounds: new Map() }
  countWorld(engine, 1)
  return first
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

function copySnapshot(saved: WorldSnapshot): WorldSnapshot {
  return {
    snapshot: saved.snapshot,
    bodies: { ...saved.bodies },
    colliders: { ...saved.colliders },
    grounds: { ...saved.grounds },
  }
}

export function saveWorld(source: PhysicsSource): WorldSnapshot {
  const live = liveWorld(source)
  live.saved ??= {
    snapshot: encodeSnapshot(live.world.takeSnapshot()),
    bodies: Object.fromEntries(live.bodies),
    colliders: Object.fromEntries(live.colliders),
    grounds: Object.fromEntries(live.grounds),
  }
  return copySnapshot(live.saved)
}

export function restoreWorld(source: PhysicsSource, saved: WorldSnapshot) {
  const live = liveWorld(source)
  const bodies = new Map(Object.entries(saved.bodies))
  const colliders = new Map(Object.entries(saved.colliders))
  const grounds = new Map(Object.entries(saved.grounds ?? {}))
  // Rapier 0.21's restoreSnapshot leaves the temporary pipeline and raw container to GC.
  const raw = live.world.serializationPipeline.raw.deserializeAll(decodeSnapshot(saved.snapshot))
  if (!raw) throw new Error('This save is damaged and cannot be read.')
  try {
    const world = Rapier.World.fromRaw(raw)
    if (
      bodies.size !== world.bodies.len() ||
      colliders.size !== world.colliders.len() ||
      new Set(bodies.values()).size !== world.bodies.len() ||
      new Set(colliders.values()).size !== world.colliders.len() ||
      [...colliders.keys()].some((name) => !name.includes(':')) ||
      [...bodies.values()].some((handle) => !world.getRigidBody(handle)) ||
      [...colliders.values()].some((handle) => !world.getCollider(handle))
    ) {
      world.free()
      throw new Error('Invalid physics handles.')
    }
    live.world.free()
    Object.assign(live, { world, bodies, colliders, grounds, saved: copySnapshot(saved) })
  } finally {
    raw.free()
  }
}
