import { cosine, normalize2D, ticksPerSecond, type Vector2D, type WorldHit2D } from '@automataframework/core'
import { lands, stepSupport, supportState } from '../capsule/support.ts'
import { hoverSpeed } from '../capsule/hover.ts'
import type { PhysicsSource } from '../shared/snapshot.ts'
import { bodyOf, bodyVelocity2D, placeBody2D } from '../bodies-2d/bodies.ts'
import { cast } from '../bodies-2d/queries.ts'
import { liveWorld2D } from '../world-2d/world.ts'
import type { FloatingCapsule2D, movementRules } from '../world-2d/movement.ts'

type Rules = ReturnType<typeof movementRules.parse>
function ask(capsule: FloatingCapsule2D) {
  return { mask: capsule.floating.groundMask, skip: [capsule.id] }
}

function probe(source: PhysicsSource, capsule: FloatingCapsule2D, position: Vector2D, oneWayFrom: number) {
  const { raySpan, height, hoverHeight, reach } = capsule.floating
  let nearest: WorldHit2D | null = null
  const sum = { x: 0, y: 0 }
  capsule.hits = 0
  for (const offset of [0, -raySpan, raySpan]) {
    const hit = cast(
      source,
      { x: position.x + offset, y: position.y },
      { x: 0, y: height / 2 + hoverHeight + reach },
      ask(capsule),
      0,
      oneWayFrom,
    )
    if (!hit) continue
    capsule.hits++
    sum.x += hit.normal2D.x
    sum.y += hit.normal2D.y
    if (!nearest || hit.distance < nearest.distance) nearest = hit
  }
  capsule.ground = nearest?.ground ?? null
  capsule.slopeNormal2D = nearest ? normalize2D(sum) : { x: 0, y: -1 }
  return nearest
}
function platform(source: PhysicsSource, name: string) {
  const body = bodyOf(source, name)
  const velocity = bodyVelocity2D(source, name)
  if (!body.isKinematic()) return velocity
  const next = body.nextTranslation(),
    position = body.translation()
  const scale = liveWorld2D(source).pixelsPerMetre * ticksPerSecond
  if (next.x !== position.x || next.y !== position.y)
    return { x: (next.x - position.x) * scale, y: (next.y - position.y) * scale }
  return velocity
}
function landing(
  capsule: FloatingCapsule2D,
  hit: WorldHit2D | null,
  feet: number,
  fall: number,
  tick: number,
  rules: Rules,
  unit: number,
) {
  const { air } = capsule
  air.peak = Math.min(air.peak, feet)
  air.fallSpeed = Math.max(air.fallSpeed, fall)
  if (!capsule.supported || !hit) {
    air.ticks++
    return
  }
  const drop = hit.position2D.y - air.peak
  const rise = (air.takeoff ?? feet) - hit.position2D.y
  if (lands(rules, tick, capsule.appeared, capsule.lastLandTick, air.ticks, drop, rise, unit)) {
    capsule.landed = { tick, drop, speed: air.fallSpeed, ground: hit.ground, position2D: hit.position2D }
    capsule.lastLandTick = tick
  }
  capsule.air = { ticks: 0, peak: feet, fallSpeed: 0, takeoff: feet }
}

export function hover(
  source: PhysicsSource,
  capsule: FloatingCapsule2D,
  position: Vector2D,
  velocity: Vector2D,
  tick: number,
  rules: Rules,
) {
  const { floating, steadyFrames } = capsule
  const ride = floating.height / 2 + floating.hoverHeight
  const skip = tick < capsule.dropUntil || (!steadyFrames && velocity.y < 0)
  const hit = probe(source, capsule, position, skip ? Infinity : floating.height / 2)
  const support = hit ? platform(source, hit.body) : { x: 0, y: 0 }
  const fall = velocity.y - support.y
  const previous = supportState(capsule, tick)
  const error = hit ? ride - hit.distance : 0
  const reachable = hit && -capsule.slopeNormal2D.y + 1e-6 >= cosine((rules.slopeLimit * Math.PI) / 180)
  const seconds = 1 / ticksPerSecond
  const result =
    reachable && tick >= previous.ignoreSupportUntil
      ? hoverSpeed(floating, {
          error,
          along: -fall,
          edgeShare: 0,
          seconds,
          riding: previous.supported || (fall > 0 && error >= -fall * seconds),
        })
      : null
  Object.assign(capsule, stepSupport(previous, result?.held ?? false, tick, floating.groundedFrames))
  capsule.standingOn = result?.held && hit ? hit.body : null
  landing(capsule, hit, position.y + ride, velocity.y, tick, rules, liveWorld2D(source).pixelsPerMetre)
  if (!result?.held) return 0
  velocity.y = support.y - (capsule.crushedTicks ? Math.min(0, result.speed) : result.speed)
  return support.x
}

export function wall(source: PhysicsSource, capsule: FloatingCapsule2D, position: Vector2D, direction: number) {
  const x = direction * (capsule.floating.radius + 0.2)
  return cast(source, position, { x, y: 0 }, ask(capsule), 0, Infinity)
}

export function nudge(
  source: PhysicsSource,
  capsule: FloatingCapsule2D,
  position: Vector2D,
  rise: number,
  amount: number,
) {
  const { height, radius } = capsule.floating
  function blocked(x: number, extra: number) {
    const head = { x, y: position.y - height / 2 + radius }
    return cast(source, head, { x: 0, y: -rise / ticksPerSecond - extra }, ask(capsule), radius, Infinity)
  }
  if (!blocked(position.x, 0)) return
  for (const x of [position.x + amount, position.x - amount]) {
    if (!blocked(x, radius)) {
      placeBody2D(source, capsule.id, { x, y: position.y })
      return
    }
  }
}
export function crushed(source: PhysicsSource, capsule: FloatingCapsule2D, position: Vector2D): 'free' | 'crushed' {
  const { height, radius, crushTicks } = capsule.floating
  function squeezed(x: number, y: number) {
    const first = cast(source, position, { x, y }, ask(capsule), 0, Infinity)
    if (!first) return false
    const other = cast(source, position, { x: -x, y: -y }, ask(capsule), 0, Infinity)
    return other && first.distance + other.distance < Math.abs(x + y) - 0.01
  }
  capsule.crushedTicks = squeezed(0, height) || squeezed(2 * radius, 0) ? capsule.crushedTicks + 1 : 0
  return capsule.crushedTicks >= crushTicks ? 'crushed' : 'free'
}
