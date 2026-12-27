import type { PhysicsSource } from '../world/world.ts'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { liveWorld, type LiveWorld } from './world.ts'

import { type PhysicsTouch as PhysicsTouch3D, type TouchState, nextTouches } from '../shared/touches.ts'
export type { PhysicsTouch3D, TouchState }
function current(source: PhysicsSource) {
  return liveWorld(source) as LiveWorld & { overlaps?: TouchState }
}
export function saveTouches(source: PhysicsSource): TouchState {
  return (current(source).overlaps ??= { inside: [], touches: [] })
}
export function loadTouches(source: PhysicsSource, { inside, touches }: TouchState) {
  current(source).overlaps = { inside, touches }
}
/**
 * Lists tracked 3D touches for the current world.
 * @param source - Physics world owner.
 */
export function touches3D(source: PhysicsSource): readonly PhysicsTouch3D[] {
  return saveTouches(source).touches
}

export function stepTouches(source: PhysicsSource) {
  const { world, bodies } = liveWorld(source)
  loadTouches(
    source,
    nextTouches(bodies, saveTouches(source).inside, (handle, hit) => {
      const rigid = world.getRigidBody(handle)
      for (let index = 0; index < rigid.numColliders(); index++) {
        const sensor = rigid.collider(index)
        if (!sensor.isSensor() || !sensor.isEnabled()) continue
        world.intersectionsWithShape(
          sensor.translation(),
          sensor.rotation(),
          sensor.shape,
          (other) => {
            const parent = other.parent()
            if (parent && other.isEnabled()) hit(parent.handle)
            return true
          },
          Rapier.QueryFilterFlags.EXCLUDE_SENSORS,
          sensor.collisionGroups(),
          undefined,
          rigid,
        )
      }
    }),
  )
}
