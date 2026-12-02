import RAPIER from '@dimforge/rapier3d-deterministic-compat'
import type { Hit, SceneQuery } from '@automataframework/core'
import { physicsWorld, pieceOf } from '../world/world.ts'

type Point = readonly [number, number, number]

function toward(from: Point, to: Point): { direction: RAPIER.Vector3; length: number } | null {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const length = Math.sqrt(dx * dx + dy * dy + dz * dz)
  if (length === 0) return null
  return { direction: new RAPIER.Vector3(dx / length, dy / length, dz / length), length }
}

const only = (skip: readonly string[]) => (collider: RAPIER.Collider) => {
  const id = pieceOf(collider.handle)
  return id !== undefined && !skip.includes(id)
}
const hit = (handle: number, distance: number): Hit => ({ distance, id: pieceOf(handle) ?? '' })

/**
 * The camera's questions answered on the running game's world (Adapter onto Rapier): only level pieces (boxes added
 * with an `id`) count, so a crate or the player never pulls the camera in.
 */
export function sceneQuery(): SceneQuery {
  return {
    castRay(from, to, skip = []) {
      const way = toward(from, to)
      if (!way) return null
      const ray = new RAPIER.Ray({ x: from[0], y: from[1], z: from[2] }, way.direction)
      const found = physicsWorld().castRay(
        ray,
        way.length,
        true,
        undefined,
        undefined,
        undefined,
        undefined,
        only(skip),
      )
      return found ? hit(found.collider.handle, found.timeOfImpact) : null
    },
    castShape(from, to, radius, skip = []) {
      const way = toward(from, to)
      if (!way) return null
      const found = physicsWorld().castShape(
        { x: from[0], y: from[1], z: from[2] },
        { x: 0, y: 0, z: 0, w: 1 },
        way.direction,
        new RAPIER.Ball(radius),
        0,
        way.length,
        true,
        undefined,
        undefined,
        undefined,
        undefined,
        only(skip),
      )
      return found ? hit(found.collider.handle, found.time_of_impact) : null
    },
  }
}
