import Rapier from '@dimforge/rapier2d-deterministic-compat'
import { type SimulationHost, type Simulation, gameTick, scale2D, ticksPerSecond } from '@automataframework/core'
import type { Scene2D } from '@automataframework/2d'
import {
  physicsHost,
  type PhysicsSource,
  type Handles,
  type WorldSnapshot,
  restoreSnapshot,
} from '../shared/snapshot.ts'
import { nextTouches, type TouchState, type PhysicsTouch } from '../shared/touches.ts'
import { physics2D, type PhysicsSettings2D } from './settings.ts'
import { roster, type Roster, finishWalks } from '../shared/characters.ts'
import type { FloatingCapsule2D } from './movement.ts'

// Solver membership is independent of the game's sixteen collision layers.
export const characterGroup = 0x0002fffe
export const floorGroup = 0x0001fffd
const worlds = Symbol('2D worlds')
/** Tracks the worlds owned by an initialised 2D physics engine. */
export type PhysicsEngine2D = { [worlds]: number }
/** Initialises the planar physics backend and returns its engine handle. */
export async function loadPhysics2D(): Promise<PhysicsEngine2D> {
  await Rapier.init()
  return { [worlds]: 0 }
}
/**
 * Reports the number of 2D physics worlds.
 * @param engine - Engine whose worlds to count.
 */
export const physicsStats2D = (engine: PhysicsEngine2D) => ({ worlds: engine[worlds] })

const key = Symbol('physics2D')
type LiveWorld2D = Handles &
  Roster<FloatingCapsule2D> & {
    world: Rapier.World
    engine: PhysicsEngine2D
    layers: string[]
    pixelsPerMetre: number
    oneWay: Set<string>
    hasCapsule: boolean
    overlaps: TouchState
    now: () => number
    content: Simulation['content']
    scene: Map<string, string>
    maps: readonly string[]
    planes: Scene2D['planes']
  }
function slot(source: PhysicsSource) {
  return physicsHost(source) as SimulationHost & { [key]?: LiveWorld2D }
}
export function liveWorld2D(source: PhysicsSource) {
  const live = slot(source)[key]
  if (!live) throw Error('Add physicsModule2D(engine) before using 2D physics.')
  return live
}
export function startWorld2D(simulation: Simulation, engine: PhysicsEngine2D, settings: PhysicsSettings2D) {
  const { layers, pixelsPerMetre, gravity2D } = physics2D(settings)
  const own = slot(simulation)
  const world = new Rapier.World(scale2D(gravity2D, 1 / pixelsPerMetre))
  world.timestep = 1 / ticksPerSecond
  stopWorld2D(own)
  own[key] = {
    ...roster<FloatingCapsule2D>(),
    world,
    engine,
    layers,
    pixelsPerMetre,
    bodies: new Map(),
    colliders: new Map(),
    grounds: new Map(),
    oneWay: new Set(),
    hasCapsule: false,
    overlaps: { inside: [], touches: [] },
    now: () => gameTick(simulation),
    content: simulation.content,
    planes: undefined,
    scene: new Map(),
    maps: [],
  }
  engine[worlds]++
  return own
}
export function stopWorld2D(source: PhysicsSource) {
  const own = slot(source)
  const live = own[key]
  if (!live) return
  live.world.free()
  live.engine[worlds]--
  delete own[key]
}

export function stepWorld2D(source: PhysicsSource) {
  const live = liveWorld2D(source)
  const { world, bodies } = live
  world.step()
  delete live.saved
  finishWalks(live)
  live.overlaps = nextTouches(bodies, live.overlaps.inside, (handle, hit) => {
    const body = world.getRigidBody(handle)
    for (let index = 0; index < body.numColliders(); index++) {
      const shape = body.collider(index)
      if (!shape.isEnabled() || !shape.isSensor()) continue
      world.intersectionsWithShape(
        shape.translation(),
        shape.rotation(),
        shape.shape,
        (other) => {
          const parent = other.parent()
          if (parent && other.isEnabled()) hit(parent.handle)
          return true
        },
        Rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        shape.collisionGroups(),
        undefined,
        body,
      )
    }
  })
}
/**
 * Lists tracked 2D touches for the current world.
 * @param source - Physics world owner.
 */
export function touches2D(source: PhysicsSource): readonly PhysicsTouch[] {
  return liveWorld2D(source).overlaps.touches
}
export function restoreWorld2D(source: PhysicsSource, saved: WorldSnapshot & TouchState & { oneWay: string[] }) {
  const live = liveWorld2D(source)
  restoreSnapshot(
    live,
    saved,
    (bytes) => live.world.serializationPipeline.raw.deserializeAll(bytes),
    Rapier.World.fromRaw,
  )
  live.oneWay = new Set(saved.oneWay)
  live.hasCapsule = [...live.colliders.values()].some(
    (handle) => live.world.getCollider(handle).solverGroups() === characterGroup,
  )
  live.overlaps = { inside: saved.inside, touches: saved.touches }
}
