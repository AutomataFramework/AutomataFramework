import {
  Events,
  gameTick,
  jumpTiming,
  length2D,
  normalize2D,
  ticksPerSecond,
  type Simulation,
  type Vector2D,
} from '@automataframework/core'
import { gravityScale, leaveSupport, recentlySupported, supportState } from '../capsule/support.ts'
import { steerPlanar, steerState } from '../capsule/steer.ts'
import type { PhysicsSource } from '../shared/snapshot.ts'
import { footsteps, travel } from '../shared/characters.ts'
import {
  bodyOf,
  placeBody2D,
  addBody2D,
  bodyPosition2D,
  bodyVelocity2D,
  setBodyGravityScale2D,
  setBodyVelocity2D,
} from '../bodies-2d/bodies.ts'
import { characterGroup, floorGroup, liveWorld2D } from '../world-2d/world.ts'
import {
  movement2D,
  movementRules,
  type Movement2D,
  type FloatingCapsule2D,
  type CharacterInput2D,
  type MovementSettings2D,
} from '../world-2d/movement.ts'
import { hover, nudge, crushed, wall } from './ground.ts'

type Rules = ReturnType<typeof movementRules.parse>
/**
 * Creates a planar character capsule and its controller state.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param position2D - Spawn position.
 * @param settings - Movement mode and floating settings.
 */
export function addFloatingCapsule2D(
  source: PhysicsSource,
  id: string,
  position2D: Vector2D,
  settings?: Pick<Movement2D, 'mode' | 'floating' | 'movement'>,
): FloatingCapsule2D {
  const { floating, mode, movement } = movement2D(settings ?? {})
  const { height, radius } = floating
  const live = liveWorld2D(source)
  gravityScale(movement.fallGravity, live.worldGravity)
  const top = mode === 'topDown'
  addBody2D(
    source,
    id,
    {
      type: 'rigidbody',
      lockRotation: true,
      gravityScale: top ? 0 : 1,
      shapes: [{ shape: 'capsule', height, radius, friction: 0 }],
    },
    position2D,
  )
  if (!live.hasCapsule) {
    for (const key of live.oneWay) live.world.getCollider(live.colliders.get(key)!).setSolverGroups(floorGroup)
    live.hasCapsule = true
  }
  bodyOf(source, id).collider(0).setSolverGroups(characterGroup)
  return { id, mode, floating, ...initialState(position2D.y + height / 2 + floating.hoverHeight, top, live.now()) }
}

function initialState(feet: number, top: boolean, tick: number) {
  return {
    ...supportState({ grounded: top, steadyFrames: 0 }, tick),
    jump: { lastGround: null, pressed: null, airJumps: 0, cut: false },
    air: { ticks: 0, peak: feet, takeoff: feet, fallSpeed: 0 },
    crushedTicks: 0,
    hits: 0,
    ground: null,
    slopeNormal2D: { x: 0, y: -1 },
    facing2D: { x: 1, y: 0 },
    standingOn: null,
    dropUntil: 0,
    landed: null,
    appeared: tick,
    stepPhase: 0,
  }
}
/**
 * Returns a planar capsule to its spawn state and clears its movement history.
 * @param simulation - Simulation that owns the body.
 * @param capsule - Controller to reset.
 * @param position2D - Optional new body centre.
 */
export function resetFloatingCapsule2D(
  simulation: Simulation,
  capsule: FloatingCapsule2D,
  position2D?: Vector2D,
): void {
  const { id, floating, mode } = capsule
  if (position2D) placeBody2D(simulation, id, position2D)
  setBodyVelocity2D(simulation, id, { x: 0, y: 0 })
  setBodyGravityScale2D(simulation, id, mode === 'topDown' ? 0 : 1)
  liveWorld2D(simulation).walks.delete(id)
  delete capsule.steering
  delete capsule.lastLandTick
  const feet = bodyPosition2D(simulation, id).y + floating.height / 2 + floating.hoverHeight
  Object.assign(capsule, initialState(feet, mode === 'topDown', gameTick(simulation)))
}

function steer(
  capsule: FloatingCapsule2D,
  direction: Vector2D,
  velocity: Vector2D,
  rules: Rules,
  ride: number,
  tick: number,
) {
  const top = capsule.mode === 'topDown'
  const input = top ? direction : { x: direction.x, y: 0 }
  const size = length2D(input)
  if (size) capsule.facing2D = normalize2D(input)
  const speed = rules.speed / Math.max(1, size)
  const support = supportState(capsule, tick)
  const next = steerPlanar(
    { x: velocity.x - ride, y: top ? velocity.y : 0 },
    { x: input.x * speed, y: input.y * speed },
    { supported: support.supported, recent: recentlySupported(support, tick, rules.supportGraceTicks) },
    rules,
    capsule.steering ?? steerState(),
    1 / ticksPerSecond,
  )
  if (rules.dynamics === 'secondOrder') capsule.steering = next.state
  else delete capsule.steering
  velocity.x = next.velocity2D.x + ride
  if (top) velocity.y = next.velocity2D.y
}
function sideView(
  source: PhysicsSource,
  capsule: FloatingCapsule2D,
  input: CharacterInput2D,
  tick: number,
  rules: Rules,
  position: Vector2D,
  velocity: Vector2D,
) {
  const live = liveWorld2D(source)
  const gravity = gravityScale(rules.fallGravity, live.worldGravity)
  if (input.dropDown) {
    capsule.dropUntil = tick + rules.dropTicks
    if (capsule.standingOn && [...live.oneWay].some((key) => key.slice(0, key.lastIndexOf(':')) === capsule.standingOn))
      Object.assign(capsule, leaveSupport(supportState(capsule, tick), tick, 1, rules.supportGraceTicks))
  }
  const previous = capsule.standingOn
  const ride = hover(source, capsule, position, velocity, tick, rules)
  if (capsule.standingOn)
    velocity.x += ride - (previous === capsule.standingOn ? bodyVelocity2D(source, previous).x : 0)
  steer(capsule, input.direction2D, velocity, rules, ride, tick)
  const side = Math.sign(input.direction2D.x)
  const contact =
    side &&
    (rules.dynamics === 'secondOrder' || rules.wallJump || rules.wallSlideSpeed !== undefined) &&
    wall(source, capsule, position, side)
  if (contact) delete capsule.steering
  const against = contact && !capsule.supported
  if (against) velocity.x = 0
  const kick = against && input.jumpPressed && rules.wallJump
  if (kick) {
    velocity.x = -side * kick.away
    velocity.y = -kick.up
    capsule.jump = { ...capsule.jump, pressed: null, lastGround: null, cut: false }
  }
  const jump = jumpTiming(
    capsule.jump,
    kick ? { jumpPressed: false, jumpHeld: true } : input,
    { rise: -velocity.y, grounded: capsule.supported ?? capsule.grounded },
    tick,
    rules,
  )
  capsule.jump = jump.timers
  velocity.y = -jump.rise
  if (jump.jumped || kick) {
    Object.assign(
      capsule,
      leaveSupport(supportState(capsule, tick), tick, rules.jumpIgnoreSupportTicks, rules.supportGraceTicks),
    )
    capsule.standingOn = null
  }
  if (velocity.y < 0 && rules.cornerNudge) nudge(source, capsule, position, -velocity.y, rules.cornerNudge)
  const sliding = against && rules.wallSlideSpeed !== undefined && velocity.y >= rules.wallSlideSpeed
  if (sliding) velocity.y = rules.wallSlideSpeed!
  setBodyGravityScale2D(source, capsule.id, capsule.supported || sliding ? 0 : gravity * jump.gravityShare)
  return !!kick || jump.jumped
}
function move(source: PhysicsSource, capsule: FloatingCapsule2D, input: CharacterInput2D, tick: number, rules: Rules) {
  const position = bodyPosition2D(source, capsule.id)
  const velocity = bodyVelocity2D(source, capsule.id)
  capsule.landed = null
  const result = crushed(source, capsule, position)
  let jumped = false
  if (capsule.mode === 'topDown') steer(capsule, input.direction2D, velocity, rules, 0, tick)
  else jumped = sideView(source, capsule, input, tick, rules, position, velocity)
  setBodyVelocity2D(source, capsule.id, velocity)
  return { jumped, position, velocity, result }
}
/**
 * Advances a planar capsule from character controls.
 * @param source - Physics world owner.
 * @param capsule - Capsule to move.
 * @param input - Movement and jump requests.
 * @param tick - Current simulation tick.
 * @param settings - Controller tuning.
 */
export function moveFloatingCapsule2D(
  source: PhysicsSource,
  capsule: FloatingCapsule2D,
  input: CharacterInput2D,
  tick: number,
  settings?: MovementSettings2D,
): 'free' | 'crushed' {
  return move(source, capsule, input, tick, movementRules.parse(settings ?? {})).result
}
/**
 * Moves a named 2D character and reports crushing and ground contact after jump input.
 * @param simulation - Simulation that owns the state.
 * @param name - Character identifier.
 * @param input - Requested movement.
 * @param options - Request the controller's grounded state alongside its status.
 */
export function moveCharacter2D(
  simulation: Simulation,
  name: string,
  input: CharacterInput2D,
  options: { reportGrounded: true },
): { status: 'free' | 'crushed'; grounded: boolean }
/**
 * Moves a named 2D character and reports crushing.
 * @param simulation - Simulation that owns the state.
 * @param name - Character identifier.
 * @param input - Requested movement.
 */
export function moveCharacter2D(simulation: Simulation, name: string, input: CharacterInput2D): 'free' | 'crushed'
export function moveCharacter2D(
  simulation: Simulation,
  name: string,
  input: CharacterInput2D,
  options?: { reportGrounded: true },
) {
  const live = liveWorld2D(simulation)
  const capsule = live.characters.get(name)
  if (!capsule) throw Error('Add characterController2D to ' + name + ' before moving it.')
  const file = live.movementFiles.get(name)
  const { movement } = movement2D(file ? simulation.content('movement2D', file) : {})
  const { position, jumped, velocity, result } = move(simulation, capsule, input, gameTick(simulation), movement)
  if (capsule.landed)
    simulation.trigger(Events.land, {
      target: name,
      position2D: capsule.landed.position2D,
      strength: capsule.landed.drop,
    })
  if (jumped) simulation.trigger(Events.jump, { target: name, position2D: position })
  if (capsule.grounded) {
    const floor = capsule.standingOn
    const before = floor ? bodyPosition2D(simulation, floor).x : 0
    live.walks.set(name, () => {
      const position2D = bodyPosition2D(simulation, name)
      const ride = floor && live.bodies.has(floor) ? bodyPosition2D(simulation, floor).x - before : 0
      const x = travel(position.x, position2D.x, velocity.x) - ride,
        y = capsule.mode === 'topDown' ? travel(position.y, position2D.y, velocity.y) : 0
      footsteps(
        simulation,
        capsule,
        Math.sqrt(x * x + y * y),
        { ...movement, stepDistance: movement.stepDistance ?? 1.4 * live.pixelsPerMetre },
        {
          target: name,
          position2D,
        },
      )
    })
  }
  return options?.reportGrounded ? { status: result, grounded: capsule.grounded } : result
}
