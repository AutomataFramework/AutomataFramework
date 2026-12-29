import { z } from 'zod'
import { type Simulation, type SimulationView, type SimulationHost, hostOf } from '@automataframework/core'

/** Identifies a simulation, view or host with physics state. */
export type PhysicsSource = Simulation | SimulationView | SimulationHost
export const physicsHost = (source: PhysicsSource) => ('state' in source ? hostOf(source.state) : source)

const charCodeChunkSize = 32_768

export function encodeSnapshot(bytes: Uint8Array): string {
  let text = ''
  for (let offset = 0; offset < bytes.length; offset += charCodeChunkSize) {
    text += String.fromCharCode(...bytes.subarray(offset, offset + charCodeChunkSize))
  }
  return btoa(text)
}

export function decodeSnapshot(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (character) => character.charCodeAt(0))
}
export type WorldSnapshot = {
  snapshot: string
  bodies: Record<string, number>
  colliders: Record<string, number>
  grounds?: Record<string, string>
}

const handles = z.record(z.string(), z.number())
export const snapshot = z.object({
  snapshot: z.string().min(1),
  inside: z.array(z.tuple([z.string(), z.string()])).default([]),
  touches: z
    .array(z.object({ area: z.string(), body: z.string(), phase: z.enum(['enter', 'stay', 'leave']) }))
    .default([]),
  bodies: handles,
  colliders: handles,
  grounds: z.record(z.string(), z.string()).default({}),
})

export type Handles = {
  bodies: Map<string, number>
  colliders: Map<string, number>
  grounds: Map<string, string>
  saved?: WorldSnapshot
}
export type EngineWorld = {
  takeSnapshot(): Uint8Array
  bodies: { len(): number }
  colliders: { len(): number }
  getRigidBody(handle: number): unknown
  getCollider(handle: number): unknown
  free(): void
}
function copySnapshot(saved: WorldSnapshot): Required<WorldSnapshot> {
  return {
    snapshot: saved.snapshot,
    bodies: { ...saved.bodies },
    colliders: { ...saved.colliders },
    grounds: { ...saved.grounds },
  }
}

export function saveSnapshot(live: Handles & { world: EngineWorld }): Required<WorldSnapshot> {
  live.saved ??= {
    snapshot: encodeSnapshot(live.world.takeSnapshot()),
    bodies: Object.fromEntries(live.bodies),
    colliders: Object.fromEntries(live.colliders),
    grounds: Object.fromEntries(live.grounds),
  }
  return copySnapshot(live.saved)
}

export function loadSnapshot(saved: unknown, restore: (data: object) => void) {
  if (saved === null) return
  if (!saved || typeof saved !== 'object' || !('format' in saved) || saved.format !== 1)
    throw new Error('This is not a save this game can read.')
  try {
    restore(saved)
  } catch {
    throw new Error('This save is damaged and cannot be read.')
  }
}

export function restoreSnapshot<World extends EngineWorld, Raw extends { free(): void }>(
  live: Handles & { world: World },
  saved: WorldSnapshot,
  deserialize: (data: Uint8Array) => Raw | undefined,
  fromRaw: (raw: Raw) => World,
) {
  const bodies = new Map(Object.entries(saved.bodies))
  const colliders = new Map(Object.entries(saved.colliders))
  const grounds = new Map(Object.entries(saved.grounds ?? {}))
  // Rapier 0.21's restoreSnapshot leaves the temporary pipeline and raw container to GC.
  const raw = deserialize(decodeSnapshot(saved.snapshot))
  if (!raw) throw new Error('This save is damaged and cannot be read.')
  try {
    const world = fromRaw(raw)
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
