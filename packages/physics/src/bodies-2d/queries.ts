import {
  length2D,
  normalize2D,
  scale2D,
  subtract2D,
  type Vector2D,
  type WorldAsk2D,
  type WorldHit2D,
  type WorldQuery2D,
} from '@automataframework/core'
import Rapier from '@dimforge/rapier2d-deterministic-compat'
import type { PhysicsSource } from '../shared/snapshot.ts'
import { allCollisionLayers, collisionGroups } from '../world/layers.ts'
import { liveWorld2D } from '../world-2d/world.ts'

const still = Object.freeze({ x: 0, y: 0 })
function* shapes(source: PhysicsSource, sensor: boolean, ask?: WorldAsk2D) {
  const live = liveWorld2D(source)
  const mask = collisionGroups(live.layers, 'world', ask?.mask) & allCollisionLayers
  live.world.propagateModifiedBodyPositionsToColliders()
  for (const [key, handle] of live.colliders) {
    const collider = live.world.getCollider(handle)
    if (!collider.isEnabled() || collider.isSensor() !== sensor || !((collider.collisionGroups() >>> 16) & mask))
      continue
    const body = key.slice(0, key.lastIndexOf(':'))
    if (!ask?.skip?.includes(body))
      yield { body, collider, oneWay: live.oneWay.has(key), ground: live.grounds.get(key) ?? 'default' }
  }
}
export function cast(
  source: PhysicsSource,
  from: Vector2D,
  delta: Vector2D,
  ask?: WorldAsk2D,
  radius = 0,
  oneWayFrom?: number,
) {
  const unit = liveWorld2D(source).pixelsPerMetre
  const reach = length2D(delta) / unit
  if (!reach) return null
  const direction = normalize2D(delta)
  const origin = scale2D(from, 1 / unit)
  const ray = new Rapier.Ray(origin, direction)
  const circle = radius > 0 ? new Rapier.Ball(radius / unit) : null
  let nearest: WorldHit2D | null = null
  for (const { collider, body, ground, oneWay } of shapes(source, false, ask)) {
    const hit = circle
      ? collider.castShape(still, circle, origin, 0, direction, 0, reach, true)
      : collider.castRayAndGetNormal(ray, reach, true)
    if (!hit) continue
    const distance = ('timeOfImpact' in hit ? hit.timeOfImpact : hit.time_of_impact) * unit
    if (oneWay && oneWayFrom !== undefined && distance < oneWayFrom) continue
    if (nearest && distance >= nearest.distance) continue
    const normal = 'normal' in hit ? hit.normal : scale2D(hit.normal2, -1)
    const normal2D = length2D(normal) > 0 ? normalize2D(normal) : scale2D(direction, -1)
    const position2D = {
      x: from.x + direction.x * distance - radius * normal2D.x,
      y: from.y + direction.y * distance - radius * normal2D.y,
    }
    nearest = { body, ground, normal2D, position2D, distance }
  }
  return nearest
}
/** Get the 2D physics queries for testing movement, sight and sensor areas.
 * @param source - Game with 2D physics enabled.
 * @example `worldQuery2D(simulation)`
 */
export function worldQuery2D(source: PhysicsSource): WorldQuery2D {
  return {
    ground: (from, reach, ask) => cast(source, from, { x: 0, y: Math.max(0, reach) }, ask),
    sight: (from, to, ask) => cast(source, from, subtract2D(to, from), ask),
    sweep: (from, to, radius, ask) => cast(source, from, subtract2D(to, from), ask, Math.max(0, radius)),
    areasAt(point) {
      const position = scale2D(point, 1 / liveWorld2D(source).pixelsPerMetre)
      const areas = new Set<string>()
      for (const { body, collider } of shapes(source, true)) if (collider.containsPoint(position)) areas.add(body)
      return [...areas].toSorted()
    },
  }
}
