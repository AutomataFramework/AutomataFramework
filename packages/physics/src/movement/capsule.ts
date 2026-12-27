import type { PhysicsSource } from '../world/world.ts'
import { add3D, clamp, dot, normalize3D, springToward, type Vector3D, type WorldHit3D } from '@automataframework/core'
import {
  addBody3D,
  bodyPosition3D,
  bodyVelocity3D,
  setBodyGravityScale3D,
  setBodyVelocity3D,
} from '../bodies/bodies.ts'
import { floatingSchema3D, type FloatingCapsule3D, type FloatingSettings3D } from '../world/movement.ts'
import { worldQuery3D } from '../bodies/queries.ts'
import { secondsPerStep } from '../world/units.ts'

/**
 * Creates a spatial character capsule and its controller state.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param position3D - Spawn position.
 * @param settings - Floating controller settings.
 */
export function addFloatingCapsule3D(
  source: PhysicsSource,
  id: string,
  position3D: Vector3D,
  settings: FloatingSettings3D = {},
): FloatingCapsule3D {
  const floating = floatingSchema3D.parse(settings)
  const { radius, height } = floating
  addBody3D(
    source,
    id,
    { type: 'rigidbody', lockRotation: true, shapes: [{ shape: 'capsule', radius, height }] },
    position3D,
  )
  return {
    id,
    floating,
    grounded: false,
    steadyFrames: 0,
    hits: 0,
    ground: null,
    slopeNormal3D: { x: 0, y: 1, z: 0 },
    facing3D: { x: 0, y: 0, z: 1 },
    landed: null,
  }
}

function rideHeight(capsule: FloatingCapsule3D) {
  return capsule.floating.height / 2 + capsule.floating.hoverHeight
}

/**
 * Finds the world position of a capsule's feet.
 * @param source - Physics world owner.
 * @param capsule - Capsule to measure.
 * @param into - Optional destination vector.
 */
export function capsuleFeet(source: PhysicsSource, capsule: FloatingCapsule3D, into?: Vector3D): Vector3D {
  const feet = bodyPosition3D(source, capsule.id, into)
  feet.y -= rideHeight(capsule)
  return feet
}

function probe(source: PhysicsSource, capsule: FloatingCapsule3D) {
  const {
    id,
    floating: { rayRing, reach, groundMask },
  } = capsule
  const { x, y, z } = bodyPosition3D(source, id)
  const query = worldQuery3D(source)
  const ask = { mask: groundMask, skip: [id] }
  const length = rideHeight(capsule) + reach
  const sum = { x: 0, y: 0, z: 0 }
  let nearest: WorldHit3D | null = null
  capsule.hits = 0
  const offsets: [number, number][] = [
    [0, 0],
    [rayRing, 0],
    [-rayRing, 0],
    [0, rayRing],
    [0, -rayRing],
  ]
  for (const [across, forward] of offsets) {
    const hit = query.ground({ x: x + across, y, z: z + forward }, length, ask)
    if (!hit) continue
    capsule.hits++
    add3D(sum, hit.normal3D, sum)
    if (!nearest || hit.distance < nearest.distance) nearest = hit
  }
  capsule.ground = nearest?.ground ?? null
  capsule.slopeNormal3D = nearest ? normalize3D(sum) : { x: 0, y: 1, z: 0 }
  return nearest
}

/**
 * Updates a capsule's floating behaviour from ground probes.
 * @param source - Physics world owner.
 * @param capsule - Capsule to update.
 * @param settings - Optional changes to floating settings.
 */
export function updateFloatingCapsule(
  source: PhysicsSource,
  capsule: FloatingCapsule3D,
  settings?: FloatingSettings3D,
): void {
  if (settings) capsule.floating = floatingSchema3D.parse({ ...capsule.floating, ...settings })
  const nearest = probe(source, capsule)
  const { id, floating, slopeNormal3D: normal } = capsule
  if (!nearest) {
    capsule.steadyFrames = 0
    capsule.grounded = false
    setBodyGravityScale3D(source, id, 1)
    return
  }
  const velocity = bodyVelocity3D(source, id)
  const along = dot(velocity, normal)
  const error = rideHeight(capsule) - nearest.distance
  const share = 1 - capsule.hits / 5
  const heightRoom = floating.heightTolerance + floating.edgeSlop * share
  const speedRoom = floating.settleSpeed + floating.edgeSpeedBonus * share
  const held = error >= -heightRoom && along <= speedRoom + floating.edgeExtraSpeed
  capsule.steadyFrames = held ? capsule.steadyFrames + 1 : 0
  capsule.grounded = capsule.steadyFrames >= floating.groundedFrames
  setBodyGravityScale3D(source, id, held ? 0 : 1)

  let speed = along
  if (along <= floating.settleSpeed) {
    const settled = Math.abs(error) <= heightRoom && Math.abs(along) <= speedRoom
    speed = settled
      ? 0
      : springToward(
          { value: 0, velocity: along },
          error,
          { speed: floating.hoverFrequency, bounce: 1 - floating.dampingRatio },
          secondsPerStep,
        ).velocity
  }
  const change = clamp(speed, -floating.maxDownSpeed, floating.maxUpSpeed) - along
  if (change !== 0)
    setBodyVelocity3D(source, id, {
      x: velocity.x + normal.x * change,
      y: velocity.y + normal.y * change,
      z: velocity.z + normal.z * change,
    })
}
