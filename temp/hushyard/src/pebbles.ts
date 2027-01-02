import {
  type Vector3D,
  add3D,
  clamp,
  distance3D,
  gameTick,
  isDown,
  lerp,
  playSound,
  scale3D,
  secondsFromTicks,
  ticksFromSeconds,
} from '@automataframework/core'
import { forward } from '@automataframework/3d/scene'
import {
  addBody3D,
  bodyPosition3D,
  bodyVelocity3D,
  removeBody3D,
  setBodyVelocity3D,
  worldQuery3D,
} from '@automataframework/physics'
import { makeNoise } from './noise.ts'
import { at, type Play } from './things.ts'

const radius = 0.07
const gravity = 9.81
const life = ticksFromSeconds(4)

/** Look up to throw far and down to drop it close. */
function throwFrom({ game }: Play) {
  const { yaw, pitch } = game.camera
  const ahead = forward(yaw)
  const power = lerp(3.4, 9.5, clamp((pitch + 50) / 50))
  return {
    from3D: add3D(game.feet3D, at(ahead.x * 0.45, 1.35, ahead.z * 0.45)),
    velocity3D: at(ahead.x * power, 3.6, ahead.z * power),
  }
}

/** Follows the arc until it meets something, in the same steps the physics takes. */
function landing(simulation: Play): Vector3D {
  const query = worldQuery3D(simulation)
  const { from3D, velocity3D } = throwFrom(simulation)
  const step = secondsFromTicks(3)
  let place = from3D
  for (let index = 0; index < 60; index += 1) {
    const next = add3D(place, scale3D(velocity3D, step))
    const hit = query.sweep(place, next, radius, { skip: ['player'] })
    if (hit) return hit.position3D
    place = next
    velocity3D.y -= gravity * step
  }
  return place
}

/** Hold to see where it lands. Let go to throw. */
export function toss(simulation: Play) {
  const { game } = simulation
  const ready = game.pebbles > 0 && game.caughtAt < 0
  if (ready && isDown(simulation, 'toss')) {
    game.landing3D = landing(simulation)
    return
  }
  const letGo = game.landing3D !== null
  game.landing3D = null
  if (!letGo || !ready) return
  const { from3D, velocity3D } = throwFrom(simulation)
  const id = 'pebble-' + game.tossed
  game.tossed += 1
  game.pebbles -= 1
  addBody3D(
    simulation,
    id,
    {
      type: 'rigidbody',
      shapes: [{ shape: 'sphere', radius, bounce: 0.42, friction: 0.7 }],
    },
    from3D,
  )
  setBodyVelocity3D(simulation, id, velocity3D)
  game.thrown.push({
    id,
    velocity3D,
    position3D: from3D,
    thrown: gameTick(simulation),
  })
}

/** Rapier reports no contacts here, so a jolt in the velocity is a knock. */
export function flyPebbles(simulation: Play) {
  const { game } = simulation
  for (const pebble of game.thrown) {
    const velocity3D = bodyVelocity3D(simulation, pebble.id)
    const falling = add3D(pebble.velocity3D, at(0, -gravity * secondsFromTicks(1), 0))
    const jolt = distance3D(velocity3D, falling)
    pebble.velocity3D = { ...velocity3D }
    pebble.position3D = { ...bodyPosition3D(simulation, pebble.id) }
    if (jolt < 1.6 || gameTick(simulation) - pebble.thrown < 2) continue
    makeNoise(simulation, pebble.position3D, clamp(jolt * 1.5, 4, 11), 'pebble')
    playSound(simulation, 'clack', {
      position3D: pebble.position3D,
      volume: clamp(jolt / 7, 0.2, 1),
      pitch: 0.2,
    })
  }
  const old = game.thrown.filter(({ thrown }) => gameTick(simulation) - thrown > life)
  for (const { id } of old) removeBody3D(simulation, id)
  if (old.length) game.thrown = game.thrown.filter((pebble) => !old.includes(pebble))
}
