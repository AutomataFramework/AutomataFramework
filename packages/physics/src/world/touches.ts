import type { PhysicsSource } from '../world/world.ts'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { liveWorld, type LiveWorld } from './world.ts'

type Pair = [string, string]
export type PhysicsTouch3D = { area: string; body: string; phase: 'enter' | 'stay' | 'leave' }
export type TouchState = { inside: Pair[]; touches: PhysicsTouch3D[] }

function current(source: PhysicsSource) {
  return liveWorld(source) as LiveWorld & { overlaps?: TouchState }
}
export function saveTouches(source: PhysicsSource): TouchState {
  return (current(source).overlaps ??= { inside: [], touches: [] })
}
export function loadTouches(source: PhysicsSource, { inside, touches }: TouchState) {
  current(source).overlaps = { inside, touches }
}
export function touches3D(source: PhysicsSource): readonly PhysicsTouch3D[] {
  return saveTouches(source).touches
}

function compare([area, body]: Pair, [other, target]: Pair) {
  if (area !== other) return area < other ? -1 : 1
  return body === target ? 0 : body < target ? -1 : 1
}

export function stepTouches(source: PhysicsSource) {
  const { world, bodies } = liveWorld(source)
  const names = new Map<number, string>()
  for (const [name, handle] of bodies) names.set(handle, name)
  const inside: Pair[] = []
  const hits = new Set<string>()
  for (const [area, handle] of bodies) {
    const rigid = world.getRigidBody(handle)
    hits.clear()
    for (let index = 0; index < rigid.numColliders(); index++) {
      const sensor = rigid.collider(index)
      if (!sensor.isSensor() || !sensor.isEnabled()) continue
      world.intersectionsWithShape(
        sensor.translation(),
        sensor.rotation(),
        sensor.shape,
        (other) => {
          const parent = other.parent()
          if (parent && other.isEnabled()) hits.add(names.get(parent.handle)!)
          return true
        },
        Rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        sensor.collisionGroups(),
        undefined,
        rigid,
      )
    }
    for (const body of hits) inside.push([area, body])
  }
  inside.sort(compare)
  const previous = saveTouches(source).inside
  const touches: PhysicsTouch3D[] = []
  let before = 0,
    after = 0
  while (before < previous.length || after < inside.length) {
    const old = previous[before],
      next = inside[after]
    const order = !old ? 1 : !next ? -1 : compare(old, next)
    const [area, body] = order < 0 ? old! : next!
    touches.push({ area, body, phase: order < 0 ? 'leave' : order > 0 ? 'enter' : 'stay' })
    if (order <= 0) before++
    if (order >= 0) after++
  }
  loadTouches(source, { inside, touches })
}
