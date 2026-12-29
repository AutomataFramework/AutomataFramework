import { hoverSpeed } from '../capsule/hover.ts'
import { gravityScale, stepSupport, supportState } from '../capsule/support.ts'
import { liveWorld, type PhysicsSource } from '../world/world.ts'
import type { CameraTarget } from '@automataframework/3d/scene'
import {
  gameTick,
  type Simulation,
  type SimulationView,
  add3D,
  dot,
  normalize3D,
  type Vector3D,
  type WorldHit3D,
} from '@automataframework/core'
import {
  addBody3D,
  bodyPosition3D,
  bodyVelocity3D,
  setBodyGravityScale3D,
  setBodyVelocity3D,
} from '../bodies/bodies.ts'
import {
  floatingSchema3D,
  movementSchema3D,
  type MovementSettings3D,
  type FloatingCapsule3D,
  type FloatingSettings3D,
} from '../world/movement.ts'
import { worldQuery3D } from '../bodies/queries.ts'
import { secondsPerStep } from '../world/units.ts'

/**
 * Creates a spatial character capsule and its controller state.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param position3D - Spawn position.
 * @param settings - Floating controller settings.
 * @param movement - Movement settings used to validate gravity at spawn.
 */
export function addFloatingCapsule3D(
  source: PhysicsSource,
  id: string,
  position3D: Vector3D,
  settings: FloatingSettings3D = {},
  movement?: MovementSettings3D,
): FloatingCapsule3D {
  const floating = floatingSchema3D.parse(settings)
  gravityScale(movementSchema3D.shape.movement.parse(movement).fallGravity, liveWorld(source).worldGravity)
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
    stepPhase: 0,
    supported: false,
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

/**
 * Describes the capsule at its feet, with impact speed only on the landing tick.
 * @param simulation - Simulation or view that owns the body.
 * @param capsule - Character to follow.
 */
export function capsuleCameraTarget(simulation: Simulation | SimulationView, capsule: FloatingCapsule3D): CameraTarget {
  const { id, facing3D, landed, stepPhase } = capsule
  return {
    body: id,
    position3D: capsuleFeet(simulation, capsule),
    facing3D: normalize3D(facing3D),
    velocity3D: bodyVelocity3D(simulation, id),
    grounded: capsule.supported ?? capsule.grounded,
    landed: landed?.tick === gameTick(simulation) ? landed.speed : 0,
    stridePhase: stepPhase,
  }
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
  if (capsule.floating.probeRays === 9) {
    const diagonal = rayRing * Math.SQRT1_2
    offsets.push([diagonal, diagonal], [-diagonal, diagonal], [diagonal, -diagonal], [-diagonal, -diagonal])
  }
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
  const tick = liveWorld(source).now()
  const support = supportState(capsule, tick)
  const velocity = bodyVelocity3D(source, id)
  const along = dot(velocity, normal)
  const hover =
    nearest && tick >= support.ignoreSupportUntil
      ? hoverSpeed(floating, {
          error: rideHeight(capsule) - nearest.distance,
          along,
          edgeShare: 1 - capsule.hits / (floating.probeRays ?? 5),
          seconds: secondsPerStep,
        })
      : null
  Object.assign(capsule, stepSupport(support, hover?.held ?? false, tick, floating.groundedFrames))
  setBodyGravityScale3D(source, id, capsule.supported ? 0 : 1)
  if (!hover?.held) return
  const change = hover.speed - along
  if (change !== 0)
    setBodyVelocity3D(source, id, {
      x: velocity.x + normal.x * change,
      y: velocity.y + normal.y * change,
      z: velocity.z + normal.z * change,
    })
}
