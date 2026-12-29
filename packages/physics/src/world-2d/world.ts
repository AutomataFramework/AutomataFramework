import Rapier from '@dimforge/rapier2d-deterministic-compat'
import { scale2D } from '@automataframework/core'
import type { Scene2D } from '@automataframework/2d'
import { worldRegistry } from '../shared/world-registry.ts'
import type { PhysicsSource, WorldSnapshot } from '../shared/snapshot.ts'
import { nextTouches, type TouchState, type PhysicsTouch } from '../shared/touches.ts'
import { physics2D, type PhysicsSettings2D } from './settings.ts'
import { roster, finishWalks } from '../shared/characters.ts'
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

const registry = worldRegistry('physics2D', {
  missing: 'Add physicsModule2D(engine) before using 2D physics.',
  create(settings: PhysicsSettings2D) {
    const { layers, pixelsPerMetre, gravity2D } = physics2D(settings)
    return {
      world: new Rapier.World(scale2D(gravity2D, 1 / pixelsPerMetre)),
      worldGravity: gravity2D.y,
      layers,
      pixelsPerMetre,
      oneWay: new Set<string>(),
      hasCapsule: false,
      overlaps: { inside: [], touches: [] } as TouchState,
      planes: undefined as Scene2D['planes'],
      scene: new Map<string, string>(),
      maps: [] as readonly string[],
    }
  },
  roster: roster<FloatingCapsule2D>,
  count(engine: PhysicsEngine2D, change) {
    engine[worlds] += change
  },
  deserialize: (world, data) => world.serializationPipeline.raw.deserializeAll(data),
  fromRaw: Rapier.World.fromRaw,
})
export const { live: liveWorld2D, start: startWorld2D, stop: stopWorld2D, save: saveWorld2D } = registry

export function stepWorld2D(source: PhysicsSource) {
  const live = registry.step(source)
  const { world, bodies } = live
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
  const live = registry.restore(source, saved)
  live.oneWay = new Set(saved.oneWay)
  live.hasCapsule = [...live.colliders.values()].some(
    (handle) => live.world.getCollider(handle).solverGroups() === characterGroup,
  )
  live.overlaps = { inside: saved.inside, touches: saved.touches }
}
