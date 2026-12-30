import {
  type Entity,
  type Vector2D,
  Events,
  clamp,
  gameTick,
  isDown,
  position2D,
  stick,
  takePress,
  wasPressed,
} from '@automataframework/core'
import { levelBusy } from '@automataframework/extensions/levels'
import { isDead } from '@automataframework/extensions/life'
import {
  type FloatingCapsule2D,
  type MovementSettings2D,
  addFloatingCapsule2D,
  bodyPosition2D,
  bodyVelocity2D,
  moveFloatingCapsule2D,
  placeBody2D,
  resetFloatingCapsule2D,
  setBodyGravityScale2D,
  setBodyVelocity2D,
} from '@automataframework/physics/2d'
import { tile } from './levels.ts'
import { widthOf } from './map.ts'
import { type Play, Moments, keeper, levelOf, newKeeper, placed } from './things.ts'
import { ring } from './tide.ts'

export const gravity = 760
const run: MovementSettings2D = {
  speed: 112,
  acceleration: 950,
  deceleration: 1200,
  airSteer: 0.75,
  jumpSpeed: 285,
  coyoteTicks: 7,
  jumpBufferTicks: 8,
  hopCut: 0.45,
  apexSpeed: 34,
  apexGravity: 0.55,
  cornerNudge: 3,
}
const body = { radius: 5, height: 16, hoverHeight: 3, reach: 4, raySpan: 3.5, hoverFrequency: 9 }
const swim = { speed: 92, gain: 11, stroke: 168, strokeTicks: 11, float: 74 }
const leap = { speed: 222, ticks: 9 }
/** The keeper floats with the head out: this far under the surface. */
const draught = 2
export const bodyId = 'keeper'

export function addKeeper(simulation: Play, at: Vector2D): Entity {
  const capsule = addFloatingCapsule2D(simulation, bodyId, at, { floating: body })
  return simulation.spawn(keeper({ ...newKeeper(), capsule }), position2D(at), placed())
}

export function placeKeeper(simulation: Play, entity: Entity, at: Vector2D) {
  const own = entity.get(keeper)!
  resetFloatingCapsule2D(simulation, own.capsule!, at)
  entity.set(keeper, { ...own, swimming: false, leapUntil: 0, knockedUntil: 0, velocity: { x: 0, y: 0 } })
  entity.set(position2D, { ...at })
}

/** Throws the keeper, whatever they were doing. */
export function throwKeeper(
  simulation: Play,
  entity: Entity,
  velocity: Vector2D,
  change: { knocked?: number; bounce?: number },
) {
  const own = entity.get(keeper)!
  const now = gameTick(simulation)
  resetFloatingCapsule2D(simulation, own.capsule!)
  setBodyVelocity2D(simulation, bodyId, velocity)
  entity.set(keeper, {
    ...own,
    swimming: false,
    leapUntil: now + leap.ticks,
    knockedUntil: now + (change.knocked ?? 0),
    bounceUntil: now + (change.bounce ?? 0),
  })
}

type Own = ReturnType<typeof ownOf>
const ownOf = (entity: Entity) => ({ ...entity.get(keeper)! })

function float(simulation: Play, own: Own, at: Vector2D, aim: Vector2D, now: number, player: number) {
  const { sea } = simulation.game
  const velocity = bodyVelocity2D(simulation, bodyId)
  const drift = sea.speed * 60
  const rest = sea.y + draught
  const deep = at.y - rest
  if (takePress(simulation, 'jump', player)) {
    if (deep < 9 && aim.y < 0.5) {
      own.leapUntil = now + leap.ticks
      own.swimming = false
      resetFloatingCapsule2D(simulation, own.capsule!)
      setBodyVelocity2D(simulation, bodyId, { x: velocity.x, y: Math.min(0, drift) * 0.35 - leap.speed })
      simulation.trigger(Moments.leap, { position2D: at, player })
      return
    }
    own.strokeUntil = now + swim.strokeTicks
    simulation.trigger(Moments.stroke, { position2D: at, player })
  }
  const speed = now < own.strokeUntil ? swim.stroke : swim.speed
  // The surface carries whoever floats at it. Further down the water lies still.
  const carried = drift * clamp(1 - deep / (tile * 2))
  const up = clamp(-deep * 7, -swim.float, swim.float) + carried
  const wanted = { x: aim.x * speed, y: Math.abs(aim.y) > 0.25 ? aim.y * speed : up }
  // Swimming up stops at the surface.
  if (wanted.y < up && deep < 12) wanted.y = up
  const share = Math.min(1, swim.gain / 60)
  setBodyGravityScale2D(simulation, bodyId, 0)
  setBodyVelocity2D(simulation, bodyId, {
    x: velocity.x + (wanted.x - velocity.x) * share,
    y: velocity.y + (wanted.y - velocity.y) * share * 1.4,
  })
}

function walk(
  simulation: Play,
  own: Own,
  capsule: FloatingCapsule2D,
  at: Vector2D,
  aim: Vector2D,
  now: number,
  player: number,
) {
  const held = isDown(simulation, 'jump', player) || now < own.bounceUntil
  const before = bodyVelocity2D(simulation, bodyId).y
  moveFloatingCapsule2D(
    simulation,
    capsule,
    {
      direction2D: { x: aim.x, y: 0 },
      jumpHeld: held,
      jumpPressed: wasPressed(simulation, 'jump', player),
      dropDown: aim.y > 0.7,
    },
    now,
    run,
  )
  const after = bodyVelocity2D(simulation, bodyId).y
  if (after < -200 && before > -150) simulation.trigger(Events.jump, { position2D: at, player })
  if (capsule.landed) {
    own.landedAt = now
    simulation.trigger(Events.land, { position2D: at, strength: clamp(capsule.landed.drop / 90), player })
  }
}

/** A stick has room for four keys, so the letters have a stick of their own. */
function steer(simulation: Play, player: number) {
  const [across, down] = stick(simulation, 'move', player)
  const [aside, dive] = stick(simulation, 'walk', player)
  return [across + aside, down + dive] as const
}

/** Walks, jumps and swims the keeper, and rings the bell. */
export function moveKeepers(simulation: Play) {
  const { sea, life, levels, homeAt } = simulation.game
  const now = gameTick(simulation)
  const still = isDead(life) || levelBusy(levels) || !!homeAt
  for (const entity of simulation.query(keeper, position2D)) {
    const player = 0
    if (!still && takePress(simulation, 'ring', player)) ring(simulation, player)
    const own = ownOf(entity)
    const capsule = own.capsule!
    const at = bodyPosition2D(simulation, bodyId)
    const [across, down] = still || now < own.knockedUntil ? [0, 0] : steer(simulation, player)
    const aim = { x: Math.abs(across) < 0.2 ? 0 : clamp(across, -1, 1), y: clamp(down, -1, 1) }
    if (aim.x) own.facing = Math.sign(aim.x)
    const under = at.y - sea.y
    const wet = now >= own.leapUntil && under > (own.swimming ? -5 : 3)
    if (wet !== own.swimming && now >= own.leapUntil) {
      const velocity = bodyVelocity2D(simulation, bodyId)
      resetFloatingCapsule2D(simulation, capsule)
      setBodyVelocity2D(simulation, bodyId, wet ? { x: velocity.x * 0.8, y: velocity.y * 0.45 } : velocity)
      own.swimming = wet
      const strength = clamp(Math.abs(velocity.y) / 300)
      if (wet) simulation.trigger(Moments.splash, { position2D: { x: at.x, y: sea.y }, strength, player })
    }
    if (still && !own.swimming) walk(simulation, own, capsule, at, { x: 0, y: 0 }, now, player)
    else if (own.swimming) float(simulation, own, at, aim, now, player)
    else if (now < own.knockedUntil) setBodyGravityScale2D(simulation, bodyId, 1)
    else walk(simulation, own, capsule, at, aim, now, player)
    entity.set(keeper, own)
  }
}

/** After the physics: reads where the keeper got to, and keeps them on the map. */
export function followBody(simulation: Play) {
  for (const entity of simulation.query(keeper)) {
    const own = entity.get(keeper)!
    const at = bodyPosition2D(simulation, bodyId)
    const velocity = bodyVelocity2D(simulation, bodyId)
    const x = clamp(at.x, 6, widthOf(levelOf(simulation.game.levels.now)) * tile - 6)
    if (x !== at.x) placeBody2D(simulation, bodyId, { x, y: at.y })
    const grounded = !own.swimming && !!own.capsule?.supported
    const stride = grounded ? own.stride + Math.abs(velocity.x) / 60 : own.stride
    entity.set(keeper, { ...own, velocity, grounded, stride })
    entity.set(position2D, { x, y: at.y })
  }
}
