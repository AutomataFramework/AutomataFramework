import { gravityScale, lands, leaveSupport, recentlySupported, supportState } from '../capsule/support.ts'
import { steerPlanar, steerState } from '../capsule/steer.ts'
import { slopeLean, turnFacing } from '../capsule/turn.ts'
import { liveWorld, type PhysicsSource } from '../world/world.ts'
import {
  type Quaternion,
  angleOf,
  jumpTiming,
  type Simulation,
  gameTick,
  cosine,
  sine,
  ticksPerSecond,
  type Vector3D,
  type WorldQuery3D,
} from '@automataframework/core'
import {
  bodyPosition3D,
  bodyVelocity3D,
  placeBody3D,
  setBodyGravityScale3D,
  setBodyVelocity3D,
} from '../bodies/bodies.ts'
import { capsuleFeet } from './capsule.ts'
import { movementSchema3D, type FloatingCapsule3D, type MovementSettings3D } from '../world/movement.ts'
import { worldQuery3D } from '../bodies/queries.ts'

const radians = Math.PI / 180
const seconds = 1 / ticksPerSecond
const schema = movementSchema3D.shape.movement
type Settings = ReturnType<typeof schema.parse>
/** Describes movement controls for a 3D character. */
export type CharacterInput3D = { direction3D: Vector3D; jumpHeld: boolean; jumpPressed: boolean; sprint: boolean }
function initialMotion(tick: number, height: number) {
  return {
    appeared: tick,
    lastGround: null as number | null,
    pressed: null as number | null,
    extra: 0,
    cut: false,
    air: 0,
    peak: height,
    takeoff: height,
    lastLandTick: null as number | null,
    steering: steerState(),
    turnVelocity: 0,
    turnTarget: 0,
    leanNormal3D: { x: 0, y: 1, z: 0 },
    fall: 0,
    lean: { value: 0, velocity: 0, previousTarget: 0 },
    reach: schema.parse(undefined).markReach,
  }
}
type Capsule = FloatingCapsule3D & { motion?: ReturnType<typeof initialMotion>; gravityScale?: number }

/**
 * Returns a capsule to its spawn state and clears its movement history.
 * @param simulation - Simulation that owns the body.
 * @param capsule - Controller to reset.
 * @param position3D - Optional new body centre.
 */
export function resetFloatingCapsule3D(
  simulation: Simulation,
  capsule: FloatingCapsule3D,
  position3D?: Vector3D,
): void {
  const { id } = capsule
  if (position3D) placeBody3D(simulation, id, position3D)
  setBodyVelocity3D(simulation, id, { x: 0, y: 0, z: 0 })
  setBodyGravityScale3D(simulation, id, 1)
  const live = liveWorld(simulation)
  live.walks.delete(id)
  const character = live.characters.get(id)
  if (character) character.distanceSinceStep = 0
  const state: Capsule = capsule
  delete state.gravityScale
  Object.assign(capsule, {
    ...supportState({ grounded: false, steadyFrames: 0 }, gameTick(simulation)),
    hits: 0,
    ground: null,
    landed: null,
    slopeNormal3D: { x: 0, y: 1, z: 0 },
    facing3D: { x: 0, y: 0, z: 1 },
    motion: initialMotion(gameTick(simulation), capsuleFeet(simulation, capsule).y),
  })
}

function steer(
  capsule: Capsule,
  motion: ReturnType<typeof initialMotion>,
  input: CharacterInput3D,
  velocity: Vector3D,
  settings: Settings,
  tick: number,
) {
  const { facing3D, slopeNormal3D: normal } = capsule
  const turn = turnFacing(
    facing3D,
    input.direction3D,
    {
      turnVelocity: motion.turnVelocity ?? 0,
      turnTarget: motion.turnTarget ?? angleOf(facing3D.x, facing3D.z),
    },
    settings,
    seconds,
  )
  capsule.facing3D = turn.facing
  motion.turnVelocity = turn.turnVelocity
  motion.turnTarget = turn.turnTarget
  let { x, z } = input.direction3D
  const along = normal.x * x + normal.z * z
  if (settings.slopeLimit && normal.y < cosine(settings.slopeLimit * radians) && along < 0) {
    const uphill = along / (normal.x * normal.x + normal.z * normal.z)
    x -= uphill * normal.x
    z -= uphill * normal.z
  }
  const speed = settings.speed * ((input.sprint && settings.sprint) || 1)
  const support = supportState(capsule, tick)
  const next = steerPlanar(
    { x: velocity.x, y: velocity.z },
    { x: x * speed, y: z * speed },
    { supported: support.supported, recent: recentlySupported(support, tick, settings.supportGraceTicks) },
    settings,
    motion.steering ?? steerState(),
    seconds,
  )
  motion.steering = next.state
  velocity.x = next.velocity2D.x
  velocity.z = next.velocity2D.y
}

function slide(source: PhysicsSource, capsule: Capsule, rise: number, nudge: number) {
  const {
    id,
    floating: { height, radius, groundMask },
  } = capsule
  const position = bodyPosition3D(source, id)
  const query = worldQuery3D(source)
  function blocked(x: number, z: number, clearance = 0) {
    const head = { x, y: position.y + height / 2 - radius, z }
    return query.sweep(head, { ...head, y: head.y + rise * seconds + clearance }, radius, {
      mask: groundMask,
      skip: [id],
    })
  }
  const { x, z } = position
  const hit = blocked(x, z)
  if (!hit) return
  const normal = hit.normal3D
  const length = Math.sqrt(normal.x * normal.x + normal.z * normal.z)
  const offsets: [number, number][] = [
    [nudge, 0],
    [-nudge, 0],
    [0, nudge],
    [0, -nudge],
  ]
  if (length) offsets.unshift([(normal.x * nudge) / length, (normal.z * nudge) / length])
  for (const [across, forward] of offsets) {
    if (!blocked(x + across, z + forward, radius)) {
      placeBody3D(source, id, { x: x + across, y: position.y, z: z + forward })
      return
    }
  }
}

/**
 * Advances a spatial capsule from character controls.
 * @param source - Physics world owner.
 * @param capsule - Capsule to move.
 * @param input - Movement and jump requests.
 * @param tick - Current simulation tick.
 * @param settings - Controller tuning.
 */
export function moveFloatingCapsule3D(
  source: PhysicsSource,
  capsule: Capsule,
  input: CharacterInput3D,
  tick: number,
  settings?: MovementSettings3D,
): void {
  moveCapsule(source, capsule, input, tick, settings)
}

export function moveCapsule(
  source: PhysicsSource,
  capsule: Capsule,
  input: CharacterInput3D,
  tick: number,
  settings?: MovementSettings3D,
) {
  const rules = schema.parse(settings)
  const { id, floating } = capsule
  const support = supportState(capsule, tick)
  const gravity = gravityScale(rules.fallGravity, liveWorld(source).worldGravity)
  const velocity = bodyVelocity3D(source, id)
  const feet = capsuleFeet(source, capsule)
  const motion = (capsule.motion ??= initialMotion(tick, feet.y))
  motion.reach = rules.markReach
  capsule.landed = null
  if (support.supported) {
    if (motion.air && capsule.ground !== null) {
      const hit = worldQuery3D(source).ground(
        bodyPosition3D(source, id),
        floating.height / 2 + floating.hoverHeight + floating.reach,
        { mask: floating.groundMask, skip: [id] },
      )
      const drop = motion.peak - (hit?.position3D.y ?? feet.y)
      const rise = (hit?.position3D.y ?? feet.y) - (motion.takeoff ?? motion.peak)
      if (lands(rules, tick, motion.appeared, motion.lastLandTick ?? undefined, motion.air, drop, rise, 1)) {
        motion.lastLandTick = tick
        capsule.landed = { tick, drop, speed: motion.fall, ground: capsule.ground, position3D: hit?.position3D ?? feet }
      }
    }
    motion.air = motion.fall = 0
    motion.takeoff = motion.peak = feet.y
  } else {
    motion.air++
    motion.peak = Math.max(motion.peak, feet.y)
    motion.fall = Math.max(motion.fall, -velocity.y)
  }
  steer(capsule, motion, input, velocity, rules, tick)
  const jump = jumpTiming(
    { lastGround: motion.lastGround, pressed: motion.pressed, airJumps: motion.extra, cut: motion.cut },
    input,
    { rise: velocity.y, grounded: support.supported },
    tick,
    rules,
  )
  motion.lastGround = jump.timers.lastGround
  motion.pressed = jump.timers.pressed
  motion.extra = jump.timers.airJumps
  motion.cut = jump.timers.cut
  velocity.y = jump.rise
  if (jump.jumped) {
    Object.assign(capsule, leaveSupport(support, tick, rules.jumpIgnoreSupportTicks, rules.supportGraceTicks))
  }
  if (velocity.y > 0 && rules.cornerNudge) slide(source, capsule, velocity.y, rules.cornerNudge)
  if (!capsule.supported) setBodyGravityScale3D(source, id, (capsule.gravityScale ?? 1) * gravity * jump.gravityShare)
  setBodyVelocity3D(source, id, velocity)
  const normal = capsule.hits >= floating.leanRays ? capsule.slopeNormal3D : null
  if (normal && (normal.x || normal.z)) motion.leanNormal3D = normal
  motion.lean = slopeLean(motion.lean, normal, recentlySupported(support, tick, rules.leanSupportTicks), rules, seconds)
  return { jumped: jump.jumped, velocity }
}

/**
 * Derives a capsule's orientation from its facing and ground slope.
 * @param capsule - Capsule with facing and slope data.
 * @param into - Optional destination quaternion.
 */
export function capsuleRotation(capsule: Capsule, into?: Quaternion): Quaternion {
  const { facing3D } = capsule
  const normal = capsule.motion?.leanNormal3D ?? capsule.slopeNormal3D
  const yaw = angleOf(facing3D.x, facing3D.z) / 2
  const tilt = normal.x || normal.z ? (capsule.motion?.lean.value ?? 0) / 2 : 0
  const scale = sine(tilt) / (Math.sqrt(normal.x * normal.x + normal.z * normal.z) || 1)
  const x = normal.z * scale,
    z = -normal.x * scale
  return Object.assign(into ?? {}, {
    x: x * cosine(yaw) - z * sine(yaw),
    y: cosine(tilt) * sine(yaw),
    z: z * cosine(yaw) + x * sine(yaw),
    w: cosine(tilt) * cosine(yaw),
  })
}

/**
 * Queries the surface beneath a capsule for a landing indicator.
 * @param source - Physics world owner.
 * @param capsule - Capsule to project.
 * @param query - World query for the landing surface.
 */
export function landingMark(source: PhysicsSource, capsule: Capsule, query: WorldQuery3D) {
  const reach = capsule.motion?.reach ?? schema.parse(undefined).markReach
  if (capsule.supported ?? capsule.grounded) return null
  if (!reach) return null
  const origin = capsuleFeet(source, capsule)
  origin.y += 0.15
  return query.ground(origin, reach, { mask: capsule.floating.groundMask, skip: [capsule.id] })
}
