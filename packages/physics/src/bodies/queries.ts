import type { PhysicsSource } from '../world/world.ts'
import {
  length3D,
  normalize3D,
  subtract3D,
  type Vector3D,
  type WorldAsk3D,
  type WorldHit3D,
  type WorldQuery3D,
} from '@automataframework/core'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { allCollisionLayers, collisionGroups } from '../world/layers.ts'
import { liveWorld } from '../world/world.ts'

function* shapes(source: PhysicsSource, sensor: boolean, ask?: WorldAsk3D) {
  const live = liveWorld(source)
  const mask = collisionGroups(live.layers, 'world', ask?.mask) & allCollisionLayers
  // The broad phase only updates on step. Queries also run during init and just after a teleport.
  live.world.propagateModifiedBodyPositionsToColliders()
  for (const [key, handle] of live.colliders) {
    const collider = live.world.getCollider(handle)
    if (!collider.isEnabled() || collider.isSensor() !== sensor || !((collider.collisionGroups() >>> 16) & mask))
      continue
    const body = key.slice(0, key.lastIndexOf(':'))
    if (!ask?.skip?.includes(body)) yield { collider, body, ground: live.grounds.get(key) ?? 'default' }
  }
}

const still = Object.freeze({ x: 0, y: 0, z: 0 })
const identity = Object.freeze({ ...still, w: 1 })
function cast(source: PhysicsSource, from: Vector3D, direction: Vector3D, reach: number, ask?: WorldAsk3D, radius = 0) {
  if (reach <= 0) return null
  const ray = new Rapier.Ray(from, direction)
  const ball = radius > 0 ? new Rapier.Ball(radius) : null
  let nearest: WorldHit3D | null = null
  for (const { collider, body, ground } of shapes(source, false, ask)) {
    let distance: number
    let normal: Vector3D
    if (ball) {
      const hit = collider.castShape(still, ball, from, identity, direction, 0, reach, true)
      if (!hit) continue
      distance = hit.time_of_impact
      // The ball has identity rotation. Its outward normal opposes the surface normal.
      normal = subtract3D(still, hit.normal2)
    } else {
      const hit = collider.castRayAndGetNormal(ray, reach, true)
      if (!hit) continue
      distance = hit.timeOfImpact
      normal = hit.normal
    }
    if (nearest && distance >= nearest.distance) continue
    const normal3D = length3D(normal) > 0 ? normalize3D(normal) : subtract3D(still, direction)
    const centre = ray.pointAt(distance)
    const position3D = {
      x: centre.x - radius * normal3D.x,
      y: centre.y - radius * normal3D.y,
      z: centre.z - radius * normal3D.z,
    }
    nearest = { body, ground, distance, normal3D, position3D }
  }
  return nearest
}

/** Get the 3D physics queries for testing movement, sight and sensor areas.
 * @param source - Game with 3D physics enabled.
 * @example `worldQuery3D(simulation)`
 */
export function worldQuery3D(source: PhysicsSource): WorldQuery3D {
  return {
    ground: (from, reach, ask) => cast(source, from, { x: 0, y: -1, z: 0 }, reach, ask),
    sight(from, to, ask) {
      const delta = subtract3D(to, from)
      return cast(source, from, normalize3D(delta), length3D(delta), ask)
    },
    sweep(from, to, radius, ask) {
      const delta = subtract3D(to, from)
      const sweepRadius = Math.max(0, radius)
      return cast(source, from, normalize3D(delta), length3D(delta), ask, sweepRadius)
    },
    areasAt(point) {
      const areas = new Set<string>()
      for (const { collider, body } of shapes(source, true)) if (collider.containsPoint(point)) areas.add(body)
      return [...areas].toSorted()
    },
  }
}
