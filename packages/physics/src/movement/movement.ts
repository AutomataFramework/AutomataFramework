import type { PhysicsSource } from '../world/world.ts'
import {
  type Quaternion3D,
  angleOf,
  arcCosine,
  clamp,
  cosine,
  sine,
  springToward,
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
import { capsuleFeet3D } from './capsule.ts'
import { movementSchema3D, type FloatingCapsule3D, type MovementSettings3D } from './settings.ts'
import { worldQuery3D } from '../bodies/queries.ts'

const radians = Math.PI / 180
const seconds = 1 / ticksPerSecond
const schema = movementSchema3D.shape.movement
type Settings = ReturnType<typeof schema.parse>
type Input = { direction3D: Vector3D; jumpHeld: boolean; jumpPressed: boolean; sprint: boolean }
function initialMotion(tick: number, height: number) {
  return {
    appeared: tick,
    lastGround: null as number | null,
    pressed: null as number | null,
    extra: 0,
    cut: false,
    air: 0,
    peak: height,
    fall: 0,
    lean: { value: 0, velocity: 0 },
    reach: 0,
  }
}
type Capsule = FloatingCapsule3D & { motion?: ReturnType<typeof initialMotion>; gravityScale?: number }

function steer(capsule: Capsule, input: Input, velocity: Vector3D, settings: Settings) {
  const { facing3D: facing, grounded, slopeNormal3D: normal } = capsule
  let { x, z } = input.direction3D
  const length = Math.sqrt(x * x + z * z)
  if (length > 0.1 && settings.turnRate) {
    const turn = settings.turnRate * radians * seconds
    const cross = facing.z * x - facing.x * z
    const angle = angleOf(cross || 0, facing.x * x + facing.z * z)
    if (Math.abs(angle) <= turn) capsule.facing3D = { x: x / length, y: 0, z: z / length }
    else {
      const side = sine(turn) * Math.sign(angle)
      capsule.facing3D = {
        x: facing.x * cosine(turn) + facing.z * side,
        y: 0,
        z: facing.z * cosine(turn) - facing.x * side,
      }
    }
  }
  const along = normal.x * x + normal.z * z
  if (settings.slopeLimit && normal.y < cosine(settings.slopeLimit * radians) && along < 0) {
    const uphill = along / (normal.x * normal.x + normal.z * normal.z)
    x -= uphill * normal.x
    z -= uphill * normal.z
  }
  const speed = settings.speed * ((input.sprint && settings.sprint) || 1)
  const target = speed * Math.sqrt(x * x + z * z)
  const flat = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z)
  if (target > 0 && flat > target) {
    const friction = grounded ? settings.groundFriction : settings.airFriction
    const share = Math.max(target / flat, 1 - friction * seconds)
    velocity.x *= share
    velocity.z *= share
  }
  const dx = x * speed - velocity.x,
    dz = z * speed - velocity.z
  const change = (target ? settings.acceleration : settings.deceleration) * (grounded ? 1 : settings.airSteer) * seconds
  const distance = Math.sqrt(dx * dx + dz * dz)
  const share = distance ? Math.min(1, change / distance) : 0
  velocity.x += dx * share
  velocity.z += dz * share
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

export function moveFloatingCapsule3D(
  source: PhysicsSource,
  capsule: Capsule,
  input: Input,
  tick: number,
  settings?: MovementSettings3D,
): void {
  const rules = schema.parse(settings)
  const { id, grounded, floating } = capsule
  const velocity = bodyVelocity3D(source, id)
  const feet = capsuleFeet3D(source, capsule)
  const motion = (capsule.motion ??= initialMotion(tick, feet.y))
  motion.reach = rules.markReach
  capsule.landed = null
  if (grounded) {
    if (
      motion.air >= rules.landAirTicks &&
      motion.air &&
      tick - motion.appeared >= rules.appearTicks &&
      capsule.ground !== null
    ) {
      const hit = worldQuery3D(source).ground(
        bodyPosition3D(source, id),
        floating.height / 2 + floating.hoverHeight + floating.reach,
        { mask: floating.groundMask, skip: [id] },
      )
      const drop = motion.peak - (hit?.position3D.y ?? feet.y)
      if (drop >= rules.landDrop)
        capsule.landed = { tick, drop, speed: motion.fall, ground: capsule.ground, position3D: hit?.position3D ?? feet }
    }
    motion.lastGround = tick
    motion.extra = motion.air = motion.fall = 0
    motion.peak = feet.y
    motion.cut = false
  } else {
    motion.air++
    motion.peak = Math.max(motion.peak, feet.y)
    motion.fall = Math.max(motion.fall, -velocity.y)
  }
  steer(capsule, input, velocity, rules)
  if (input.jumpPressed) motion.pressed = tick
  const regular = motion.lastGround !== null && tick - motion.lastGround <= rules.coyoteTicks
  if (
    rules.jumpSpeed &&
    motion.pressed !== null &&
    tick - motion.pressed <= rules.jumpBufferTicks &&
    (regular || motion.extra < rules.airJumps)
  ) {
    if (!regular) motion.extra++
    motion.lastGround = motion.pressed = null
    motion.cut = false
    capsule.grounded = false
    capsule.steadyFrames = 0
    velocity.y = rules.jumpSpeed
  }
  if (velocity.y > 0) {
    if (!input.jumpHeld && !motion.cut && rules.hopCut && motion.lastGround === null && !grounded) {
      velocity.y *= rules.hopCut
      motion.cut = true
    }
    if (rules.cornerNudge) slide(source, capsule, velocity.y, rules.cornerNudge)
  }
  if (!capsule.steadyFrames) {
    const light = input.jumpHeld && Math.abs(velocity.y) < rules.apexSpeed
    setBodyGravityScale3D(source, id, (capsule.gravityScale ?? 1) * ((light && rules.apexGravity) || 1))
  }
  setBodyVelocity3D(source, id, velocity)
  const limit = rules.leanMost * radians
  const slope = arcCosine(clamp(capsule.slopeNormal3D.y, -1, 1))
  const lean = motion.lean
  if (capsule.hits < floating.leanRays || !rules.leanShare || !limit) lean.value = lean.velocity = 0
  else
    springToward(lean, Math.min(limit, slope * rules.leanShare), { speed: floating.hoverFrequency, bounce: 0 }, seconds)
  lean.value = clamp(lean.value, 0, limit)
}

export function capsuleRotation3D(capsule: Capsule, into?: Quaternion3D): Quaternion3D {
  const { facing3D, slopeNormal3D: normal } = capsule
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

export function landingMark3D(source: PhysicsSource, capsule: Capsule, query: WorldQuery3D) {
  const reach = capsule.motion?.reach ?? schema.parse(undefined).markReach
  return capsule.grounded || !reach
    ? null
    : query.ground(bodyPosition3D(source, capsule.id), reach, { mask: capsule.floating.groundMask, skip: [capsule.id] })
}
